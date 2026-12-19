import { expect, mock, test } from 'claude-code/testing'
import { isMale, REFRESH_INTERVAL_MILLISECONDS } from './register'

declare const setTimeout: (callback: (value?: unknown) => void, ms: number) => unknown

const TURN = { durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as const
const RUN = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const

const GERMAN = 'Sprich den gesamten Text durchgehend mit deutscher Aussprache und deutscher Satzmelodie, auch bei englischen Wörtern und wenn ein Satz mit einem englischen Wort beginnt.'
const gender = (voice: string) => (isMale(voice) ? 'male' : 'female')
const spoken = (text: string, voice = 'Sulafat', instructions = '') => [gender(voice), voice, [instructions, GERMAN].filter(Boolean).join(' '), text].join('\x1f')

const fields = (input?: string) => {
  const [, voice, instructions, text] = (input ?? '').split('\x1f')
  return { voice, instructions, text }
}

const signal = <T>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(r => (resolve = r))
  return { promise, resolve }
}

test('speaks a finished answer only in auto mode, with the chosen voice', async ($, on) => {
  const spawned = signal<{ argv: readonly string[]; input?: string }>()
  const spawns: unknown[] = []
  const status: (string | undefined)[] = []
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', (_, e) => {
    status.push(e.text)
    return { value: undefined }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    spawns.push(e)
    spawned.resolve(e)
    return { value: { code: 0, signal: null } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.turn.complete({ ...TURN, answer: 'Erste Antwort' })
  await $.command.run({ ...RUN, command: 'speak', args: 'auto' })
  await $.command.run({ ...RUN, command: 'speak', args: 'voice' })
  await $.turn.complete({ ...TURN, answer: 'Zweite **Antwort**' })
  const { argv, input } = await spawned.promise
  await new Promise(done => setTimeout(done, 50))

  expect(spawns).toHaveLength(1)
  expect(argv).toEqual(['bash', expect.stringContaining('speak.sh'), ''])
  expect(input).toBe(spoken('Zweite Antwort.', 'Charon'))
  expect(input?.split('\x1f')[0]).toBe('male')
  expect(status.at(-1)).toBe('Claude Sprachmodus: auto · Männlich (Charon)')
})

test('ignores subagent answers and asks for a key when none is set', async ($, on) => {
  const toasted = signal<string>()
  const toasts: string[] = []
  mock.store(on, { auto: true })
  mock.env(on, {})
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    toasted.resolve(e.text)
    return { value: undefined }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))

  await $.turn.complete({ ...TURN, answer: 'Bericht', agentId: 'a1' })
  await $.turn.complete({ ...TURN, answer: 'Antwort' })

  expect(await toasted.promise).toBe('Vorlesen: OPENROUTER_TTS_API_KEY ist nicht gesetzt')
  expect(toasts).toHaveLength(1)
})

test('/speak without an answer says so', async ($, on) => {
  mock.store(on)
  const { text } = await $.command.run({ ...RUN, command: 'speak', args: '' })

  expect(text).toBe('Noch keine Antwort zum Vorlesen.')
})

const PANE = {
  plugin: 'speak',
  component: 'Pane',
  requestId: 'speak',
  props: { title: 'Sprachmodus', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

test('the pane switches mode and voice, and the choice survives in the store', async ($, on) => {
  const status: (string | undefined)[] = []
  mock.store(on)
  mock.env(on, {})
  on('ui.status', (_, e) => {
    status.push(e.text)
    return { value: undefined }
  })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'auto' })
  await ui.press({ key: 'voice-male' })
  expect(status.at(-1)).toBe('Claude Sprachmodus: auto · Männlich (Charon)')

  await ui.press({ key: 'manual' })
  await ui.press({ key: 'voice-female-next' })
  expect(status.at(-1)).toBe('Claude Sprachmodus: manuell · Weiblich (Vindemiatrix)')
  await ui.unmount()
})

test('the play button reads the last answer and turns into stop', async ($, on) => {
  const started = signal<string | undefined>()
  const release = signal<void>()
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    started.resolve(e.input)
    await release.promise
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Hallo Welt' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'play' })

  expect(await started.promise).toBe(spoken('Hallo Welt.'))
  expect((await ui.find({ key: 'play' }))?.text).toBe('■ Stop')
  const stopped = ui.press({ key: 'play' })
  release.resolve()
  await stopped
  expect((await ui.find({ key: 'play' }))?.text).toBe('▶ Vorlesen')
  await ui.unmount()
})

test('/speak panel opens the pane', async ($, on) => {
  const opened: string[] = []
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  const { text } = await $.command.run({ ...RUN, command: 'speak', args: 'panel' })

  expect(opened).toEqual(['speak'])
  expect(text).toBe('Panel geöffnet.')
})

test('the panel opens at session start only when the option is on', async ($, on) => {
  const opened: string[] = []
  mock.store(on, { panel: true })
  mock.env(on, {})
  on('fs.read', () => ({ value: '{"version":"1.2.3"}' }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await new Promise(done => setTimeout(done, 50))

  expect(opened).toEqual(['speak'])
})

test('the option is switched from the pane and with /speak panel auto', async ($, on) => {
  mock.store(on)
  mock.env(on, {})
  on('ui.status', () => ({ value: undefined }))

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'panel-auto' })
  expect((await ui.find({ key: 'panel-auto' }))?.text).toBe('● Beim Start öffnen')

  const { text } = await $.command.run({ ...RUN, command: 'speak', args: 'panel auto' })
  expect(text).toBe('Das Panel öffnet sich nicht mehr beim Start.')
  await ui.unmount()
})

test('the chosen style goes to the script as instructions, after the German pronunciation hint', async ($, on) => {
  const inputs: (string | undefined)[] = []
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    inputs.push(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Hallo' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'play' })
  await ui.press({ key: 'style-ruhig' })
  await ui.press({ key: 'play' })
  await ui.press({ key: 'style-variabel' })
  await ui.press({ key: 'play' })
  await new Promise(done => setTimeout(done, 50))

  expect(inputs.map(input => fields(input).instructions)).toEqual([
    GERMAN,
    `Sprich ruhig, gelassen und in angenehm langsamem Tempo. ${GERMAN}`,
    expect.stringMatching(new RegExp(`^Passe Tonfall und Tempo dem Inhalt an.* ${GERMAN}$`)),
  ])
  await ui.unmount()
})

test('the target language goes to the script as a language code, auto sends none', async ($, on) => {
  const argvs: (readonly string[])[] = []
  const status: (string | undefined)[] = []
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', (_, e) => {
    status.push(e.text)
    return { value: undefined }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    argvs.push(e.argv)
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Hallo' })
  const first = await $.command.run({ ...RUN, command: 'speak', args: 'language' })
  expect(first.text).toBe('Sprache: Deutsch')
  expect(status.at(-1)).toBe('Claude Sprachmodus: manuell · Weiblich (Sulafat) · Deutsch')
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  await new Promise(done => setTimeout(done, 50))
  await $.command.run({ ...RUN, command: 'speak', args: 'language' })
  await $.command.run({ ...RUN, command: 'speak', args: 'language' })
  expect(status.at(-1)).toBe('Claude Sprachmodus: manuell · Weiblich (Sulafat)')
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  await new Promise(done => setTimeout(done, 50))

  expect(argvs.map(argv => argv[2])).toEqual(['de-DE', ''])
})

test('/speak style cycles through the styles and shows it in the status', async ($, on) => {
  const status: (string | undefined)[] = []
  mock.store(on)
  mock.env(on, {})
  on('ui.status', (_, e) => {
    status.push(e.text)
    return { value: undefined }
  })

  const first = await $.command.run({ ...RUN, command: 'speak', args: 'style' })
  expect(first.text).toBe('Stil: Ruhig')
  expect(status.at(-1)).toBe('Claude Sprachmodus: manuell · Weiblich (Sulafat) · Ruhig')
  for (let i = 0; i < 4; i++) await $.command.run({ ...RUN, command: 'speak', args: 'style' })
  expect(status.at(-1)).toBe('Claude Sprachmodus: manuell · Weiblich (Sulafat)')
})

test('the arrows step through a list, wrap around, and the voice reaches the script', async ($, on) => {
  const inputs: (string | undefined)[] = []
  const status: (string | undefined)[] = []
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', (_, e) => {
    status.push(e.text)
    return { value: undefined }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    inputs.push(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Hallo' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.press({ key: 'voice-male-prev' })
  expect(status.at(-1)).toBe('Claude Sprachmodus: manuell · Männlich (Alnilam)')

  for (let i = 0; i < 8; i++) await ui.press({ key: 'voice-female-prev' })
  expect(status.at(-1)).toBe('Claude Sprachmodus: manuell · Weiblich (Callirrhoe)')

  await ui.press({ key: 'play' })
  await new Promise(done => setTimeout(done, 50))
  expect(inputs[0]).toBe(spoken('Hallo.', 'Callirrhoe'))
  await ui.unmount()
})

test('the sample button speaks a fixed sentence with the active voice and stops on a second press', async ($, on) => {
  const started = signal<{ argv: readonly string[]; input?: string }>()
  const release = signal<void>()
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('process.spawn', async function* (_, e) {
    started.resolve(e)
    await release.promise
    return { value: { code: 0, signal: null } }
  })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'voice-male' })
  await ui.press({ key: 'voice-sample' })
  const { argv, input } = await started.promise

  expect(input).toContain(spoken('Hallo, so klinge ich.', 'Charon'))
  expect((await ui.find({ key: 'voice-sample' }))?.text).toBe('■')

  const stopped = ui.press({ key: 'voice-sample' })
  release.resolve()
  await stopped
  expect((await ui.find({ key: 'voice-sample' }))?.text).toBe('♪')
  await ui.unmount()
})

test('switching the voice while a sample plays restarts the sample with the new voice', async ($, on) => {
  const inputs: (string | undefined)[] = []
  const release = signal<void>()
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('process.spawn', async function* (_, e) {
    inputs.push(e.input)
    await release.promise
    return { value: { code: 0, signal: null } }
  })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'voice-sample' })
  await ui.press({ key: 'voice-female-next' })
  await ui.press({ key: 'voice-male' })
  await new Promise(done => setTimeout(done, 50))

  expect(inputs.map(input => fields(input).voice)).toEqual(['Sulafat', 'Vindemiatrix', 'Charon'])
  expect((await ui.find({ key: 'voice-sample' }))?.text).toBe('■')
  release.resolve()
  await new Promise(done => setTimeout(done, 50))
  await ui.unmount()
})

test('a failing spawn is reported, not swallowed', async ($, on) => {
  const toasted = signal<string>()
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('ui.toast', (_, e) => {
    toasted.resolve(e.text)
    return { value: undefined }
  })
  on('process.spawn', async function* () {
    throw new Error('bash fehlt')
  })

  await $.turn.complete({ ...TURN, answer: 'Hallo' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'play' })

  expect(await toasted.promise).toMatch(/^Vorlesen fehlgeschlagen: /)
  await ui.unmount()
})

test('a hint of the script is shown although the speech succeeded', async ($, on) => {
  const toasted = signal<string>()
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('ui.toast', (_, e) => {
    toasted.resolve(e.text)
    return { value: undefined }
  })
  on('process.spawn', async function* () {
    yield { stream: 'stderr', text: 'mpv: noise\nHinweis: nc fehlt\n' } as const
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Hallo' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'play' })

  expect(await toasted.promise).toBe('Vorlesen: Hinweis: nc fehlt')
  await ui.unmount()
})

test('a stop while the start is still pending cancels it', async ($, on) => {
  const gate = signal<void>()
  const spawns: unknown[] = []
  mock.store(on)
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('env.get', async () => {
    await gate.promise
    return { value: 'sk-test' }
  })
  on('process.spawn', async function* (_, e) {
    spawns.push(e)
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Hallo' })
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  await $.command.run({ ...RUN, command: 'speak', args: 'stop' })
  gate.resolve()
  await new Promise(done => setTimeout(done, 50))

  expect(spawns).toHaveLength(0)
})

test('of two overlapping starts only the latest one plays', async ($, on) => {
  const gate = signal<void>()
  const inputs: (string | undefined)[] = []
  mock.store(on)
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('env.get', async () => {
    await gate.promise
    return { value: 'sk-test' }
  })
  on('process.spawn', async function* (_, e) {
    inputs.push(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Erste Antwort' })
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  await $.turn.complete({ ...TURN, answer: 'Zweite Antwort' })
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  gate.resolve()
  await new Promise(done => setTimeout(done, 50))

  expect(inputs).toHaveLength(1)
  expect(inputs[0]).toContain('Zweite Antwort')
})

test('in auto mode a follow-up answer waits for the one being spoken', async ($, on) => {
  const first = signal<void>()
  const inputs: (string | undefined)[] = []
  mock.store(on, { auto: true })
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    inputs.push(e.input)
    if (inputs.length === 1) await first.promise
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Lange Antwort' })
  await new Promise(done => setTimeout(done, 50))
  await $.turn.complete({ ...TURN, answer: 'Kurz' })
  await new Promise(done => setTimeout(done, 50))
  expect(inputs).toEqual([spoken('Lange Antwort.')])

  first.resolve()
  await new Promise(done => setTimeout(done, 50))
  expect(inputs).toEqual([spoken('Lange Antwort.'), spoken('Kurz.')])
})

test('a prompt the person did not type does not cut the answer being spoken', async ($, on) => {
  const first = signal<void>()
  const inputs: (string | undefined)[] = []
  let killed = false
  mock.store(on, { auto: true })
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('process.spawn', async function* (_, e) {
    inputs.push(e.input)
    if (inputs.length === 1) {
      await first.promise
      killed = true
    }
    return { value: { code: 0, signal: null } }
  })

  await $.turn.complete({ ...TURN, answer: 'Lange Antwort' })
  await new Promise(done => setTimeout(done, 50))
  await $.prompt.submit({ text: 'Nachricht vom Agenten', isMeta: true })
  await $.turn.complete({ ...TURN, answer: 'Kurz' })
  await new Promise(done => setTimeout(done, 50))
  expect(inputs).toEqual([spoken('Lange Antwort.')])
  expect(killed).toBe(false)
})

test('an auto answer waits for a manual replay instead of cutting it', async ($, on) => {
  const gates = [signal<void>(), signal<void>()]
  const events: string[] = []
  let spawned = 0
  mock.store(on, { auto: true })
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    const gate = gates[spawned++]
    events.push(`start ${e.input}`)
    await gate?.promise
    events.push(`end ${e.input}`)
    return { value: { code: 0, signal: null } }
  })
  const wait = () => new Promise(done => setTimeout(done, 50))

  await $.turn.complete({ ...TURN, answer: 'Erste' })
  await wait()
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  await wait()
  await $.turn.complete({ ...TURN, answer: 'Dritte' })
  await wait()
  expect(events).toEqual([`start ${spoken('Erste.')}`, `start ${spoken('Erste.')}`])

  gates[0]?.resolve()
  gates[1]?.resolve()
  await wait()
  const [erste, dritte] = [spoken('Erste.'), spoken('Dritte.')]
  expect(events).toEqual([`start ${erste}`, `start ${erste}`, `end ${erste}`, `end ${erste}`, `start ${dritte}`, `end ${dritte}`])
})

test('a stop from outside is no failure and drops the waiting answers', async ($, on) => {
  const gate = signal<void>()
  const toasts: string[] = []
  let spawned = 0
  mock.store(on, { auto: true })
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'test' })
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('process.spawn', async function* () {
    spawned++
    await gate.promise
    return { value: { code: 143, signal: null } }
  })
  const wait = () => new Promise(done => setTimeout(done, 50))

  await $.turn.complete({ ...TURN, answer: 'Erste' })
  await wait()
  await $.turn.complete({ ...TURN, answer: 'Zweite' })
  gate.resolve()
  await wait()

  expect(toasts).toEqual([])
  expect(spawned).toBe(1)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ key: 'play' }))?.text).toBe('▶ Vorlesen')
  await ui.unmount()
})

test('a setting changed in another session reaches the pane and the status line', async ($, on) => {
  const status: (string | undefined)[] = []
  const clock = mock.clock(on)
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  mock.env(on, {})
  on('fs.read', () => ({ value: '{"version":"1.2.3"}' }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', (_, e) => {
    status.push(e.text)
    return { value: undefined }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const shown = status.length
  await clock.advance(REFRESH_INTERVAL_MILLISECONDS)
  expect(status.length).toBe(shown)

  store.auto = true
  await clock.advance(REFRESH_INTERVAL_MILLISECONDS)
  expect(status.at(-1)).toBe('Claude Sprachmodus: auto · Weiblich (Sulafat)')
  expect((await ui.find({ key: 'auto' }))?.text).toMatch(/^●/)
  await ui.unmount()
})

test('a speaker is read in its own voice and style, an unknown voice falls back to the chosen one', async ($, on) => {
  const started = signal<string | undefined>()
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('fs.read', () => ({
    value: JSON.stringify({
      Developer: { voice: 'Nirgendwo', style: 'ruhig' },
      Security: { voice: 'Puck', style: 'unbekannt' },
    }),
  }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    started.resolve(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.turn.complete({ ...TURN, answer: '**Developer:** Ja.\n\n- **Security:** Nein.\n\n**Ziel:** Frieden.' })
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  const input = await started.promise
  await new Promise(done => setTimeout(done, 50))

  expect(input).toBe(
    [
      spoken('Developer: Ja.', 'Sulafat', 'Sprich ruhig, gelassen und in angenehm langsamem Tempo.'),
      spoken('Security: Nein.', 'Puck'),
      spoken('Ziel: Frieden.'),
    ].join('\n'),
  )
})

test('an inherited object key is not taken for a style, the speaker gets the chosen one', async ($, on) => {
  const started = signal<string | undefined>()
  mock.store(on, { style: 'ruhig' })
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('fs.read', () => ({ value: JSON.stringify({ Developer: { voice: 'Leda', style: 'constructor' } }) }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    started.resolve(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.turn.complete({ ...TURN, answer: '**Developer:** Ja.' })
  await $.command.run({ ...RUN, command: 'speak', args: '' })

  expect(await started.promise).toBe(spoken('Developer: Ja.', 'Leda', 'Sprich ruhig, gelassen und in angenehm langsamem Tempo.'))
  await new Promise(done => setTimeout(done, 50))
})

test('a speaker is announced by its say name unless the language is English', async ($, on) => {
  const inputs: (string | undefined)[] = []
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('fs.read', () => ({ value: JSON.stringify({ Developer: { voice: 'Leda', style: 'normal', say: 'Entwickler' } }) }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    inputs.push(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.turn.complete({ ...TURN, answer: '**Developer:** Ja.' })
  for (const args of ['', 'language', '', 'language', '']) {
    await $.command.run({ ...RUN, command: 'speak', args })
    await new Promise(done => setTimeout(done, 50))
  }

  expect(inputs).toEqual([spoken('Entwickler: Ja.', 'Leda'), spoken('Entwickler: Ja.', 'Leda'), ['female', 'Leda', '', 'Developer: Ja.'].join('\x1f')])
})

test('a speaker changed in the panel is stored, survives a new session and is used on the next play', async ($, on) => {
  const started = signal<string | undefined>()
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('fs.read', () => ({
    value: JSON.stringify({
      Developer: { voice: 'Leda', style: 'normal' },
      Security: { voice: 'Charon', style: 'ruhig' },
    }),
  }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    started.resolve(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-council' })
  await ui.press({ key: 'speaker-Security-voice-next' })
  await ui.press({ key: 'speaker-Security-style-next' })
  await ui.unmount()

  expect(store['speaker.Security.voice']).toBe('Enceladus')
  expect(store['speaker.Security.style']).toBe('schnell')
  expect(store['speaker.Developer.voice']).toBeUndefined()
  expect(store.speakers).toBeUndefined()

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.turn.complete({ ...TURN, answer: '**Developer:** Eins.\n\n**Security:** Zwei.' })
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  const input = await started.promise
  await new Promise(done => setTimeout(done, 50))

  expect(input).toBe(
    [spoken('Developer: Eins.', 'Leda'), spoken('Security: Zwei.', 'Enceladus', 'Sprich zügig und sachlich, in schnellem Tempo.')].join('\n'),
  )
})

test('the speaker sample plays the sample sentence in the speaker voice and style', async ($, on) => {
  const started = signal<string | undefined>()
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('fs.read', () => ({ value: JSON.stringify({ Security: { voice: 'Charon', style: 'ruhig' } }) }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('process.spawn', async function* (_, e) {
    started.resolve(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-council' })
  await ui.press({ key: 'speaker-Security-sample' })

  expect(await started.promise).toContain(spoken('Hallo, so klinge ich.', 'Charon', 'Sprich ruhig, gelassen und in angenehm langsamem Tempo.'))
  await new Promise(done => setTimeout(done, 50))
  await ui.unmount()
})

test('two overlapping speaker edits both survive in the store', async ($, on) => {
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  on('fs.read', () => ({
    value: JSON.stringify({
      Developer: { voice: 'Leda', style: 'normal' },
      Security: { voice: 'Charon', style: 'ruhig' },
    }),
  }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-council' })
  await Promise.all([
    ui.press({ key: 'speaker-Security-voice-next' }),
    ui.press({ key: 'speaker-Developer-style-next' }),
    ui.press({ key: 'speaker-Security-style-next' }),
  ])
  await ui.unmount()

  expect(store['speaker.Security.voice']).toBe('Enceladus')
  expect(store['speaker.Developer.style']).toBe('ruhig')
  expect(store['speaker.Security.style']).toBe('schnell')
})

test('the council tab reads only the last answer, the voice tab reads all of them', async ($, on) => {
  const inputs: (string | undefined)[] = []
  mock.store(on)
  mock.env(on, { OPENROUTER_TTS_API_KEY: 'sk-test' })
  on('fs.read', () => ({ value: JSON.stringify({ Developer: { voice: 'Puck' } }) }))
  on('command.register', () => ({ value: { command: 'speak' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('process.spawn', async function* (_, e) {
    inputs.push(e.input)
    return { value: { code: 0, signal: null } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.turn.complete({ ...TURN, answer: 'Warte auf Security.' })
  await $.turn.complete({ ...TURN, answer: '**Developer:** Ja.' })

  await $.command.run({ ...RUN, command: 'speak', args: '' })
  await new Promise(done => setTimeout(done, 50))
  expect(inputs.at(-1)).toBe([spoken('Warte auf Security.'), spoken('Developer: Ja.', 'Puck')].join('\n'))

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-council' })
  await $.command.run({ ...RUN, command: 'speak', args: '' })
  await new Promise(done => setTimeout(done, 50))
  expect(inputs.at(-1)).toBe(spoken('Developer: Ja.', 'Puck'))
  await ui.unmount()
})
