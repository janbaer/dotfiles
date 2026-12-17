import { atom, read, update, type EngineInterface, type Register } from 'claude-code'
import type { Decision, Effort, Route } from '../types'
import { buildRequest } from './request'

const LOG_PROMPT_CHARS = 2000
const SESSION_MESSAGE = /^\s*<(agent-message|task-notification|cross-session-message)\b/

type Mode = 'auto' | 'manual'
type Config = { model: string; minModelConfidence: number; minEffortConfidence: number; timeoutMs: number }

const route = atom({ plugin: 'model-router', key: 'route' } as const, {
  isDecided: false,
  pending: null,
  suggestion: null,
  failure: null,
  model: null,
  effort: null,
  base: null,
  baseEffort: null,
} as Route)

const family = (model: string) => model.match(/haiku|sonnet|opus|fable/)?.[0] ?? model

const label = (model: string, effort?: unknown) => (effort ? `${model} ${effort}` : model)

async function mode($: EngineInterface): Promise<Mode> {
  return (await $.store.get('mode')) === 'auto' ? 'auto' : 'manual'
}

async function showStatus($: EngineInterface, detail?: string) {
  const { suggestion, failure, isDecided } = await read($, route)
  const parts = [`Modus: ${(await mode($)) === 'auto' ? 'auto' : 'manuell'}`]
  if (isDecided) parts.push(`Vorschlag: ${suggestion ?? 'keiner'}`)
  if (failure) parts.push(failure)
  if (detail) parts.push(detail)
  $.ui.status(parts.join(' · '))
}

async function readConfig($: EngineInterface): Promise<Config> {
  const config = JSON.parse(await $.fs.read(`${$.plugin.root}/config.json`))
  const missing = ['model', 'minModelConfidence', 'minEffortConfidence', 'timeoutMs'].filter(key => config[key] === undefined)
  if (missing.length) throw new Error(`${missing.join(', ')} fehlt in config.json`)
  return config
}

async function decide($: EngineInterface, config: Config, prompt: string): Promise<Decision> {
  const key = await $.env.get('OPENROUTER_API_KEY')
  if (!key) throw new Error('OPENROUTER_API_KEY fehlt')
  const questions = JSON.parse(await $.fs.read(`${$.plugin.root}/criteria.json`))
  const request = $.http.fetch('https://openrouter.ai/api/alpha/decisions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(buildRequest(config.model, questions, prompt)),
  })
  const res = await Promise.race([request, $.clock.sleep(config.timeoutMs).then(() => null)])
  if (!res) throw new Error(`${config.model} antwortet nicht (Timeout)`)
  if (!res.ok) throw new Error(`${config.model} antwortet nicht (HTTP ${res.status})`)
  const answers = JSON.parse(res.text).answers
  const { model, effort } = answers ?? {}
  if (!model?.choice) throw new Error(`${config.model} liefert keine Auswahl`)
  const hasEffort = effort?.choice && effort.choice in questions.effort.criteria && effort.confidence >= config.minEffortConfidence
  return {
    choice: model.choice,
    confidence: model.confidence,
    effort: hasEffort ? (effort.choice as Effort) : null,
  }
}

async function logDecision($: EngineInterface, model: string, decision: Decision | null, prompt: string) {
  const line = [
    new Date().toISOString(),
    model,
    decision?.choice ?? 'error',
    decision?.confidence ?? 0,
    prompt.slice(0, LOG_PROMPT_CHARS).replace(/\s+/g, ' '),
    decision?.effort ?? '',
  ].join('\t')
  const file = `${await $.env.get('HOME')}/.local/state/claude-model-router/decisions.tsv`
  await $.process.run(['sh', '-c', 'mkdir -p "${1%/*}" && cat >>"$1"', 'sh', file], {
    stdin: `${line}\n`,
  })
}

async function accept($: EngineInterface, decision: Decision, current: string): Promise<boolean> {
  if ((await mode($)) === 'auto') return true
  const proposal = label(decision.choice, decision.effort)
  const target = `Zu ${proposal} wechseln`
  const answer = await $.ui
    .ask(
      `Der Router schlägt ${proposal} statt ${current} vor (Sicherheit ${Math.round(decision.confidence * 100)} %). Für diese Session wechseln?`,
      { options: [target, `Bei ${current} bleiben`], header: 'Model-Router' },
    )
    .catch(() => null)
  return answer === target
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'model-router',
      description: 'Modus des Model-Routers: auto wechselt selbst, manual fragt nach',
      argumentHint: '[auto|manual]',
    })
    await showStatus($)
    return started
  })

  on('command.run', { command: 'model-router' }, async ($, e) => {
    const arg = e.args.trim()
    if (arg === 'auto' || arg === 'manual') {
      await $.store.set('mode', arg)
      await showStatus($)
      return {
        text: arg === 'auto' ? 'Router wechselt das Modell selbst.' : 'Router fragt vor jedem Wechsel nach.',
      }
    }
    return { text: `Modus: ${await mode($)}. Umschalten mit /model-router auto oder /model-router manual.` }
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.origin.kind !== 'composer' || (await read($, route)).isDecided) return next(e)
    await update($, route, r => ({ ...r, isDecided: true }))
    if (e.command) return next(e)

    const fail = async (error: unknown) => {
      const failure = `Router wirkungslos: ${error instanceof Error ? error.message : String(error)}`
      await update($, route, r => ({ ...r, failure }))
      return null
    }
    const config = await readConfig($).catch(fail)
    const decision = config && (await decide($, config, e.text).catch(fail))
    if (config && !SESSION_MESSAGE.test(e.text)) await logDecision($, config.model, decision, e.text).catch(() => {})
    if (config && decision && decision.confidence >= config.minModelConfidence) {
      await update($, route, r => ({ ...r, pending: decision, suggestion: decision.choice }))
    }
    await showStatus($)
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (e.agentId) return yield* next(e)
    let r = await read($, route)

    if (r.pending) {
      const decision = { ...r.pending, effort: r.pending.effort ?? e.effort ?? null }
      const current = label(family(e.model), e.effort)
      const changed = decision.choice !== family(e.model) || decision.effort !== (e.effort ?? null)
      const isSwitch = changed && (await accept($, decision, current))
      r = await update($, route, s => ({
        ...s,
        pending: null,
        model: isSwitch ? decision.choice : null,
        effort: isSwitch ? decision.effort : null,
        base: e.model,
        baseEffort: e.effort ?? null,
      }))
      if (!isSwitch) await showStatus($, changed ? `abgelehnt, bleibt bei ${current}` : undefined)
    }

    if (!r.model) return yield* next(e)
    if (e.model !== r.base || (e.effort ?? null) !== r.baseEffort) {
      await update($, route, s => ({ ...s, model: null }))
      await showStatus($, 'aus nach /model')
      return yield* next(e)
    }

    const result = yield* next({
      ...e,
      model: e.model.includes(r.model) ? e.model : r.model,
      effort: r.effort ?? e.effort,
    })
    await showStatus($, `antwortet: ${result.usage?.model ?? '?'}`)
    return result
  })
}
