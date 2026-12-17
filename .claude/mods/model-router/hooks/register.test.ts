import { expect, mock, test } from 'claude-code/testing'

const CONFIG = JSON.stringify({ model: 'x/decider', minModelConfidence: 0.4, minEffortConfidence: 0.6, timeoutMs: 3000 })
const CRITERIA = JSON.stringify({
  model: { instructions: 'm', criteria: { sonnet: 's' } },
  effort: { instructions: 'e', criteria: { high: 'h' } },
})
const RUN = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const

function setup(on: any, confidence: number, config = CONFIG) {
  const seen = { status: '', requested: [] as string[], logged: '' }
  mock.store(on)
  mock.env(on, { HOME: '/home/x', OPENROUTER_API_KEY: 'k' })
  mock.clock(on)
  on('fs.read', (_: unknown, e: any) => ({ value: String(e.path).endsWith('config.json') ? config : CRITERIA }))
  on('http.fetch', (_: unknown, e: any) => {
    seen.requested.push(JSON.stringify(e))
    const answers = { model: { choice: 'sonnet', confidence }, effort: { choice: 'high', confidence } }
    return { value: { ok: true, status: 200, text: JSON.stringify({ answers }) } }
  })
  on('process.run', (_: unknown, e: any) => {
    seen.logged += String(e.init?.stdin)
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('ui.status', (_: unknown, e: any) => {
    seen.status = JSON.stringify(e)
    return { value: undefined }
  })
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  return seen
}

test('suggests a model between the model and the effort threshold, without the effort', async ($, on) => {
  const seen = setup(on, 0.5)
  await $.prompt.submit({ text: 'fix it', ...RUN })
  expect(seen.requested.join('')).toContain('x/decider')
  expect(seen.status).toContain('Vorschlag: sonnet')
  expect(seen.logged).toContain('x/decider\tsonnet\t0.5\tfix it\t\n')
})

test('logs the effort above its threshold', async ($, on) => {
  const seen = setup(on, 0.7)
  await $.prompt.submit({ text: 'fix it', ...RUN })
  expect(seen.logged).toContain('\thigh\n')
})

test('suggests nothing below the model threshold', async ($, on) => {
  const seen = setup(on, 0.3)
  await $.prompt.submit({ text: 'fix it', ...RUN })
  expect(seen.status).toContain('Vorschlag: keiner')
})

test('a broken config lets the prompt through', async ($, on) => {
  const seen = setup(on, 0.9, '{not json')
  const result = await $.prompt.submit({ text: 'fix it', ...RUN })
  expect(result.text).toBe('fix it')
  expect(seen.requested).toHaveLength(0)
})
