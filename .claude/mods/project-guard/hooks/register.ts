import { atom, read, update, type EngineInterface, type Register } from 'claude-code'
import type { Guard } from '../types'
import { buildRequest, type Project, type Question } from './request'

type Decision = { choice: string; confidence: number }

const CONTINUE = 'Hier weiter'
const CANCEL = 'Abbrechen'
const LOG_PROMPT_CHARS = 200

const guard = atom({ plugin: 'project-guard', key: 'guard' } as const, { silenced: [] } as Guard)

async function enabled($: EngineInterface) {
  return (await $.store.get('enabled')) !== false
}

async function currentFolder($: EngineInterface) {
  const root = (await $.session.repo())?.root ?? (await $.session.root())
  return root.split('/').filter(Boolean).pop() ?? ''
}

async function log($: EngineInterface, ...fields: string[]) {
  const file = `${await $.env.get('HOME')}/.local/state/claude-project-guard/decisions.tsv`
  await $.process.run(['sh', '-c', 'mkdir -p "${1%/*}" && cat >>"$1"', 'sh', file], {
    stdin: `${[new Date().toISOString(), ...fields].join('\t')}\n`,
  })
}

async function classify($: EngineInterface, question: Question, projects: Project[], current: string, text: string): Promise<Decision> {
  const key = await $.env.get('OPENROUTER_API_KEY')
  if (!key) throw new Error('OPENROUTER_API_KEY fehlt')
  const request = $.http.fetch('https://openrouter.ai/api/alpha/decisions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(buildRequest(question, projects, current, text)),
  })
  const res = await Promise.race([request, $.clock.sleep(question.timeoutMs).then(() => null)])
  if (!res) throw new Error(`${question.model} antwortet nicht (Timeout)`)
  if (!res.ok) throw new Error(`${question.model} antwortet nicht (HTTP ${res.status})`)
  const topic = JSON.parse(res.text).answers?.topic
  if (!topic?.choice) throw new Error(`${question.model} liefert keine Auswahl`)
  return { choice: topic.choice, confidence: topic.confidence }
}

async function readQuestion($: EngineInterface): Promise<Question> {
  const question = JSON.parse(await $.fs.read(`${$.plugin.root}/question.json`))
  const missing = ['model', 'minConfidence', 'timeoutMs', 'instructions', 'criteria'].filter(key => question[key] === undefined)
  if (missing.length) throw new Error(`${missing.join(', ')} fehlt in question.json`)
  return question
}

type Verdict = { drop: string } | { context: string } | null

async function check($: EngineInterface, text: string): Promise<Verdict> {
  if (!(await enabled($))) return null
  const projects: Project[] = JSON.parse(await $.fs.read(`${$.plugin.root}/projects.json`))
  const current = await currentFolder($)
  if (!projects.some(project => project.folder === current)) return null

  const question = await readQuestion($)
  const decision = await classify($, question, projects, current, text)
  const target = projects.find(project => project.folder === decision.choice)
  const foreign = target && target.folder !== current && decision.confidence >= question.minConfidence
  if (!foreign || (await read($, guard)).silenced.includes(target.folder)) return null

  const answer = await $.ui
    .ask(`Der Prompt klingt nach ${target.folder} (${target.description}). Hier senden?`, {
      options: [CONTINUE, CANCEL],
      header: 'Project guard',
    })
    .catch(() => CANCEL)
  const outcome = answer === CONTINUE ? 'continue' : answer === CANCEL ? 'cancel' : 'note'
  await log($, current, target.folder, String(decision.confidence), outcome, text.slice(0, LOG_PROMPT_CHARS).replace(/\s+/g, ' ')).catch(() => {})

  if (outcome === 'continue') {
    await update($, guard, g => ({ ...g, silenced: [...g.silenced, target.folder] }))
    return null
  }
  if (outcome === 'note') return { context: `Answer of the user to the project-guard question: ${answer}` }
  return { drop: `Prompt gehört wohl nach ${target.folder}.` }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'project-guard',
      description: 'Warns before a prompt goes to the wrong project session',
      argumentHint: '[on|off]',
    })
    return started
  })

  on('command.run', { command: 'project-guard' }, async ($, e) => {
    const arg = e.args.trim()
    if (arg === 'on' || arg === 'off') await $.store.set('enabled', arg === 'on')
    return { text: `Project guard: ${(await enabled($)) ? 'on' : 'off'}. Switch with /project-guard on or /project-guard off.` }
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.origin.kind !== 'composer' || e.command) return next(e)
    let failure: string | undefined
    const verdict = await check($, e.text).catch(error => {
      failure = `Project guard wirkungslos: ${error instanceof Error ? error.message : String(error)}`
      return null
    })
    $.ui.status(failure)
    if (!verdict) return next(e)
    if ('drop' in verdict) return verdict
    return next({ ...e, context: [...(e.context ?? []), verdict.context] })
  })
}
