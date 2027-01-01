import { atom, read, update, type EngineInterface, type Register } from 'claude-code'
import type { Guard } from '../types'
import { buildRequest, type Project, type Question } from './request'

type Decision = { choice: string; confidence: number }

const CONTINUE = 'Hier weiter'
const CANCEL = 'Abbrechen'
const LOG_PROMPT_CHARS = 200
const FORGEJO_HOST = 'forgejo.home.janbaer.de'
// `forgejo` is the SSH name in the remotes, the API answers only on FORGEJO_HOST.
const FORGEJO_REMOTE_HOSTS = ['forgejo', FORGEJO_HOST]
// The engine reports a skill by the `name` in its SKILL.md, not by its folder.
const CONFIRMED_COMMANDS = [
  'forgejo-release',
  'forgejo-pr-create',
  'forgejo-pr-feedback',
  'forgejo-pr-merge',
  'forgejo-issue-finish',
  'renovate-pr',
  'feature-branch-merge',
]

const guard = atom({ plugin: 'project-guard', key: 'guard' } as const, { silenced: [] } as Guard)

async function enabled($: EngineInterface) {
  return (await $.store.get('enabled')) !== false
}

async function currentFolder($: EngineInterface) {
  const root = (await $.session.repo())?.root ?? (await $.session.root())
  return root.split('/').filter(Boolean).pop() ?? ''
}

async function log($: EngineInterface, project: string, target: string, confidence: string, outcome: string, prompt: string) {
  const file = `${await $.env.get('HOME')}/.local/state/claude-project-guard/decisions.tsv`
  const excerpt = prompt.slice(0, LOG_PROMPT_CHARS).replace(/\s+/g, ' ')
  await $.process.run(['sh', '-c', 'mkdir -p "${1%/*}" && cat >>"$1"', 'sh', file], {
    stdin: `${[new Date().toISOString(), project, target, confidence, outcome, excerpt].join('\t')}\n`,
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

async function ask($: EngineInterface, question: string) {
  const answer = await $.ui.ask(question, { options: [CONTINUE, CANCEL], header: 'Project guard' }).catch(() => CANCEL)
  const outcome = answer === CONTINUE ? 'continue' : answer === CANCEL ? 'cancel' : 'note'
  return { outcome, context: `Answer of the user to the project-guard question: ${answer}` }
}

async function prInRepo($: EngineInterface, number: string): Promise<boolean | null> {
  const remote = await $.process.run(['git', 'remote', 'get-url', 'origin'], {})
  const match = /^(?:https?:\/\/|ssh:\/\/git@|git@)([^/:]+)[:/]([^/]+)\/(.+?)(?:\.git)?$/.exec(String(remote.stdout).trim())
  const token = await $.env.get('FORGEJO_API_TOKEN')
  if (!match || !token) return null
  const [, host, owner, repo] = match
  if (!FORGEJO_REMOTE_HOSTS.includes(host)) return null
  const res = await $.http.fetch(`https://${FORGEJO_HOST}/api/v1/repos/${owner}/${repo}/pulls/${number}`, {
    headers: { Authorization: `token ${token}` },
  })
  if (res.status === 200) return true
  if (res.status === 404) return false
  return null
}

async function checkCommand($: EngineInterface, command: string, args: string, text: string): Promise<Verdict> {
  if (!CONFIRMED_COMMANDS.includes(command) || !(await enabled($))) return null
  const current = await currentFolder($)
  const number = args.trim()
  if (command === 'renovate-pr' && /^\d+$/.test(number)) {
    const inRepo = await prInRepo($, number).catch(() => null)
    if (inRepo === true) return null
    if (inRepo === false) return { drop: `PR #${number} gibt es nicht in ${current}.` }
  }
  const { outcome } = await ask($, `/${command} in ${current} ausführen?`)
  await log($, current, `/${command}`, '-', outcome, text).catch(() => {})
  return outcome === 'continue' ? null : { drop: `/${command} in ${current} abgebrochen.` }
}

async function check($: EngineInterface, text: string): Promise<Verdict> {
  if (!(await enabled($))) return null
  const projects: Project[] = JSON.parse(await $.fs.read(`${$.plugin.root}/projects.json`))
  const current = await currentFolder($)
  if (!projects.some(project => project.folder === current)) return null

  const question = await readQuestion($)
  const decision = await classify($, question, projects, current, text)
  const target = projects.find(project => project.folder === decision.choice)
  if (!target || target.folder === current || (await read($, guard)).silenced.includes(target.folder)) return null
  if (decision.confidence < question.minConfidence) {
    await log($, current, target.folder, String(decision.confidence), 'unsure', text).catch(() => {})
    return null
  }

  const { outcome, context } = await ask($, `Der Prompt klingt nach ${target.folder} (${target.description}). Hier senden?`)
  await log($, current, target.folder, String(decision.confidence), outcome, text).catch(() => {})

  if (outcome === 'continue') {
    await update($, guard, g => ({ ...g, silenced: [...g.silenced, target.folder] }))
    return null
  }
  if (outcome === 'note') return { context }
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
    if (e.origin.kind !== 'composer') return next(e)
    let failure: string | undefined
    const verdict = await (e.command ? checkCommand($, e.command.name, e.command.args ?? '', e.text) : check($, e.text)).catch(error => {
      failure = `Project guard wirkungslos: ${error instanceof Error ? error.message : String(error)}`
      return null
    })
    $.ui.status(failure)
    if (!verdict) return next(e)
    if ('drop' in verdict) return verdict
    return next({ ...e, context: [...(e.context ?? []), verdict.context] })
  })
}
