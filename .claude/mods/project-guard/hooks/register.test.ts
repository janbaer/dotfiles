import { expect, mock, test } from 'claude-code/testing'

const PROJECTS = JSON.stringify([
  { folder: 'dotfiles', description: 'Config' },
  { folder: 'ansible-homelab', description: 'Playbooks' },
])
const QUESTION = JSON.stringify({ model: 'm', minConfidence: 0.6, timeoutMs: 3000, instructions: 'x', criteria: {} })
const RUN = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const

type Options = {
  enabled?: boolean
  projects?: string
  question?: string
  fails?: 'repo' | 'store' | 'state.get' | 'state.set'
  downstreamFails?: boolean
  model?: { choice: string; confidence: number } | 'error'
  origin?: string
  prStatus?: number
}

function setup(on: any, answers: (string | 'esc')[], options: Options = {}) {
  const { enabled = true, projects = PROJECTS, fails, downstreamFails = false, model = { choice: 'ansible-homelab', confidence: 0.9 } } = options
  const asked: string[] = []
  const logged: string[] = []
  const statuses: string[] = []
  const prRequests: string[] = []
  const calls = { downstream: 0, injected: 0 }
  const fail = (event: string) => () => {
    calls.injected++
    throw new Error(`${event} failed`)
  }
  if (fails === 'store') on('store.get', fail('store.get'))
  else mock.store(on, enabled ? {} : { enabled: false })
  if (fails === 'state.get') on('state.get', fail('state.get'))
  if (fails === 'state.set') on('state.set', fail('state.set'))
  mock.env(on, { HOME: '/home/x', FORGEJO_API_TOKEN: 'test', OPENROUTER_API_KEY: 'k' })
  mock.clock(on)
  on('http.fetch', (_: unknown, e: any) => {
    if (String(e.url).includes('/pulls/')) {
      prRequests.push(String(e.url))
      return { value: { ok: options.prStatus === 200, status: options.prStatus, text: '' } }
    }
    return {
      value:
        options.model === 'error'
          ? { ok: false, status: 500, text: '' }
          : { ok: true, status: 200, text: JSON.stringify({ answers: { topic: options.model ?? model } }) },
    }
  })
  on('session.repo', fails === 'repo' ? fail('session.repo') : () => ({ value: { root: '/home/x/Projects/dotfiles', remote: null, internal: false } }))
  on('fs.read', (_: unknown, e: any) => ({
    value: String(e.path).endsWith('question.json') ? (options.question ?? QUESTION) : projects,
  }))
  on('tool.call', (_: unknown, e: any) => {
    if (e.tool !== 'AskUserQuestion') return undefined
    const question = e.questions[0].question as string
    asked.push(question)
    const answer = answers.shift()
    if (answer === undefined || answer === 'esc') return { deny: 'dismissed' }
    return { result: { questions: e.questions, answers: { [question]: answer } }, text: answer }
  })
  on('process.run', (_: unknown, e: any) => {
    if (e.argv?.[0] === 'git') {
      return { value: { exitCode: 0, stdout: `${options.origin}\n`, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    logged.push(String(e.init?.stdin))
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('prompt.submit', (_: unknown, e: any) => {
    calls.downstream++
    if (downstreamFails) throw new Error('downstream failed')
    return { text: e.text, context: e.context }
  })
  on('ui.status', (_: unknown, e: any) => {
    statuses.push(JSON.stringify(e))
    return { value: undefined }
  })
  return { asked, logged, statuses, prRequests, calls }
}

test('cancel drops the prompt', async ($, on) => {
  const seen = setup(on, ['Abbrechen'])
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(result.drop).toContain('ansible-homelab')
  expect(seen.logged.join('')).toContain('cancel')
  expect(seen.logged.join('')).toContain('run ansible now')
})

test('Esc counts as cancel', async ($, on) => {
  setup(on, ['esc'])
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(result.drop).toBeDefined()
})

test('continue sends the prompt and silences that project for the session', async ($, on) => {
  const seen = setup(on, ['Hier weiter'])
  const first = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  const second = await $.prompt.submit({ text: 'ansible again', ...RUN })
  expect(first.drop).toBeUndefined()
  expect(second.drop).toBeUndefined()
  expect(seen.asked).toHaveLength(1)
})

test('free text keeps the prompt and hands the answer to the model', async ($, on) => {
  const seen = setup(on, ['Frage die ansible-homelab Session'])
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(result.drop).toBeUndefined()
  expect(result.context).toEqual(['Answer of the user to the project-guard question: Frage die ansible-homelab Session'])
  expect(seen.logged.join('')).toContain('note')
})

test('does not ask when switched off', async ($, on) => {
  const seen = setup(on, ['Abbrechen'], { enabled: false })
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(result.drop).toBeUndefined()
  expect(seen.asked).toHaveLength(0)
})

const release = { text: '/jb-forgejo-release', command: { name: 'forgejo-release', args: '' }, ...RUN }

test('a release asks every time and names the session project', async ($, on) => {
  const seen = setup(on, ['Hier weiter', 'Abbrechen'])
  const first = await $.prompt.submit(release)
  const second = await $.prompt.submit(release)
  expect(first.drop).toBeUndefined()
  expect(second.drop).toContain('dotfiles')
  expect(seen.asked).toEqual(Array(2).fill('/forgejo-release in dotfiles ausführen?'))
  expect(seen.calls.downstream).toBe(1)
  expect(seen.logged.join('')).toContain('cancel')
})

test('a release asks in a project missing from the list, without the decision model', async ($, on) => {
  const seen = setup(on, ['Abbrechen'], { projects: '[]', model: 'error' })
  const result = await $.prompt.submit(release)
  expect(result.drop).toBeDefined()
  expect(seen.asked).toHaveLength(1)
})

test('free text stops a release', async ($, on) => {
  const seen = setup(on, ['nein, falsches Projekt'])
  const result = await $.prompt.submit(release)
  expect(result.drop).toBeDefined()
  expect(seen.calls.downstream).toBe(0)
})

test('a release does not ask when switched off', async ($, on) => {
  const seen = setup(on, ['Abbrechen'], { enabled: false })
  const result = await $.prompt.submit(release)
  expect(result.drop).toBeUndefined()
  expect(seen.asked).toHaveLength(0)
})

test('does not ask for any other slash command', async ($, on) => {
  const seen = setup(on, ['Abbrechen'])
  const result = await $.prompt.submit({ text: '/foo ansible', command: { name: 'foo', args: 'ansible' }, ...RUN })
  expect(result.drop).toBeUndefined()
  expect(seen.asked).toHaveLength(0)
})

const renovate = { text: '/renovate-pr 12', command: { name: 'renovate-pr', args: '12' }, ...RUN }

for (const origin of ['ssh://git@forgejo/jan/dotfiles.git', 'git@forgejo:jan/dotfiles.git', 'https://forgejo.home.janbaer.de/jan/dotfiles']) {
  test(`a renovate PR found behind ${origin} passes without a question`, async ($, on) => {
    const seen = setup(on, ['Abbrechen'], { origin, prStatus: 200 })
    const result = await $.prompt.submit(renovate)
    expect(result.drop).toBeUndefined()
    expect(seen.asked).toHaveLength(0)
    expect(seen.prRequests).toEqual(['https://forgejo.home.janbaer.de/api/v1/repos/jan/dotfiles/pulls/12'])
  })
}

test('a renovate PR missing in the repo is dropped', async ($, on) => {
  const seen = setup(on, [], { origin: 'ssh://git@forgejo/jan/dotfiles.git', prStatus: 404 })
  const result = await $.prompt.submit(renovate)
  expect(result.drop).toContain('#12')
  expect(seen.asked).toHaveLength(0)
})

test('the Forgejo token is not sent for a repo on another host', async ($, on) => {
  const seen = setup(on, ['Abbrechen'], { origin: 'git@github.com:janbaer/dotfiles.git', prStatus: 200 })
  await $.prompt.submit(renovate)
  expect(seen.prRequests).toHaveLength(0)
  expect(seen.asked).toHaveLength(1)
})

test('a broken project list lets the prompt through once', async ($, on) => {
  const seen = setup(on, ['Abbrechen'], { projects: '{not json' })
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(result.drop).toBeUndefined()
  expect(result.text).toBe('run ansible now')
  expect(seen.asked).toHaveLength(0)
  expect(seen.calls.downstream).toBe(1)
  expect(seen.statuses.at(-1)).toContain('Project guard wirkungslos')
})

for (const fails of ['repo', 'store'] as const) {
  test(`a failing ${fails} lets the prompt through once without asking`, async ($, on) => {
    const seen = setup(on, ['Abbrechen'], { fails })
    const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
    expect(seen.calls.injected).toBeGreaterThan(0)
    expect(result.drop).toBeUndefined()
    expect(result.text).toBe('run ansible now')
    expect(seen.asked).toHaveLength(0)
    expect(seen.calls.downstream).toBe(1)
  })
}

test('a failing state hook after "Hier weiter" still sends the prompt once', async ($, on) => {
  const seen = setup(on, ['Hier weiter'], { fails: 'state.set' })
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(seen.calls.injected).toBeGreaterThan(0)
  expect(seen.asked).toHaveLength(1)
  expect(result.drop).toBeUndefined()
  expect(result.text).toBe('run ansible now')
  expect(seen.calls.downstream).toBe(1)
})

test('a failing downstream handler propagates and is not retried', async ($, on) => {
  const seen = setup(on, ['Hier weiter'], { downstreamFails: true })
  await expect($.prompt.submit({ text: 'run ansible now', ...RUN })).rejects.toThrow()
  expect(seen.calls.downstream).toBe(1)
})

test('a failing state.get hook is skipped by the engine and the guard works on the default state', async ($, on) => {
  const seen = setup(on, ['Hier weiter'], { fails: 'state.get' })
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(seen.calls.injected).toBeGreaterThan(0)
  expect(seen.asked).toHaveLength(1)
  expect(result.drop).toBeUndefined()
  expect(result.text).toBe('run ansible now')
  expect(seen.calls.downstream).toBe(1)
})

const pass = (name: string, options: Options) =>
  test(name, async ($, on) => {
    const seen = setup(on, ['Abbrechen'], options)
    const result = await $.prompt.submit({ text: 'Kannst du bitte Grafana deployen?', ...RUN })
    expect(result.drop).toBeUndefined()
    expect(seen.asked).toHaveLength(0)
    expect(seen.logged).toHaveLength(0)
  })

pass('a task for the own project passes', { model: { choice: 'dotfiles', confidence: 0.9 } })
pass('a prompt to another session passes', { model: { choice: 'message', confidence: 0.95 } })
pass('a general prompt passes', { model: { choice: 'general', confidence: 0.9 } })
pass('a failing decision model passes', { model: 'error' })

pass('a session of an unknown project is never asked', { projects: JSON.stringify([{ folder: 'other', description: 'x' }]) })

test('an unsure decision passes and is logged', async ($, on) => {
  const seen = setup(on, ['Abbrechen'], { model: { choice: 'ansible-homelab', confidence: 0.4 } })
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(result.drop).toBeUndefined()
  expect(seen.asked).toHaveLength(0)
  expect(seen.logged).toHaveLength(1)
  expect(seen.logged[0]).toContain('dotfiles\tansible-homelab\t0.4\tunsure\trun ansible now')
})

test('a failing decision model shows in the status until it answers again', async ($, on) => {
  const options: Options = { model: 'error' }
  const seen = setup(on, ['Hier weiter'], options)
  await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(seen.statuses.at(-1)).toContain('Project guard wirkungslos: m antwortet nicht (HTTP 500)')
  options.model = { choice: 'general', confidence: 0.9 }
  await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(seen.statuses.at(-1)).not.toContain('wirkungslos')
})

test('a misspelled threshold shows in the status and lets the prompt through', async ($, on) => {
  const seen = setup(on, ['Abbrechen'], { question: QUESTION.replace('minConfidence', 'minConfidenc') })
  const result = await $.prompt.submit({ text: 'run ansible now', ...RUN })
  expect(result.text).toBe('run ansible now')
  expect(seen.asked).toHaveLength(0)
  expect(seen.statuses.at(-1)).toContain('Project guard wirkungslos: minConfidence fehlt in question.json')
})
