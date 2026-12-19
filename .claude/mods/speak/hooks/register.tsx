import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, HookStream, ProcessSpawnChunk, ProcessSpawnResult, Register } from 'claude-code'
import type { Language, Sample, Speaker, Style, View, Voice } from '../types'
import { toChunks, toSpeech } from './spoken'

const PANE = 'speak'
export const REFRESH_INTERVAL_MILLISECONDS = 5000
const view = atom({ plugin: 'speak', key: 'view' } as const, { isAuto: false, voice: 'Sulafat', isPlaying: false, isPanelAuto: false, style: 'normal', language: 'auto', sampling: null, speakers: {}, tab: 'voice' } as View, {
  shape: 'view-7',
})

const FEMALE = ['Achernar', 'Aoede', 'Autonoe', 'Callirrhoe', 'Despina', 'Erinome', 'Gacrux', 'Kore', 'Laomedeia', 'Leda', 'Pulcherrima', 'Sulafat', 'Vindemiatrix', 'Zephyr']
const MALE = ['Achird', 'Algenib', 'Algieba', 'Alnilam', 'Charon', 'Enceladus', 'Fenrir', 'Iapetus', 'Orus', 'Puck', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Umbriel', 'Zubenelgenubi']

const US = '\x1f'
const VOICES = [...FEMALE, ...MALE]

const SAMPLE = 'Hallo, so klinge ich. Der Build ist durchgelaufen, alle Tests sind grün.'

const GROUPS = [
  { name: 'female', title: 'Weiblich', list: FEMALE, fallback: 'Sulafat' },
  { name: 'male', title: 'Männlich', list: MALE, fallback: 'Charon' },
] as const

export const isMale = (voice: Voice) => MALE.includes(voice)
const voiceLabel = (voice: Voice) => `${isMale(voice) ? 'Männlich' : 'Weiblich'} (${voice})`

const STYLES: Record<Style, { label: string; instructions: string }> = {
  normal: { label: 'Normal', instructions: '' },
  ruhig: { label: 'Ruhig', instructions: 'Sprich ruhig, gelassen und in angenehm langsamem Tempo.' },
  schnell: { label: 'Schnell', instructions: 'Sprich zügig und sachlich, in schnellem Tempo.' },
  lustig: { label: 'Lustig', instructions: 'Sprich locker, humorvoll und mit einem verschmitzten Unterton.' },
  variabel: {
    label: 'Variabel',
    instructions:
      'Passe Tonfall und Tempo dem Inhalt an: sachlich und zügig bei technischen Details, ruhig bei Erklärungen, locker bei Erfolgen, ernst bei Fehlern und Warnungen.',
  },
}

const STYLE_NAMES = Object.keys(STYLES) as Style[]

const GERMAN_PRONUNCIATION =
  'Sprich den gesamten Text durchgehend mit deutscher Aussprache und deutscher Satzmelodie, auch bei englischen Wörtern und wenn ein Satz mit einem englischen Wort beginnt.'

const resolve = ({ voice, style }: Partial<Speaker> = {}, fallbackVoice: Voice, fallbackStyle: Style) => ({
  voice: voice && VOICES.includes(voice) ? voice : fallbackVoice,
  style: style && Object.hasOwn(STYLES, style) ? style : fallbackStyle,
})

const LANGUAGES: Record<Language, { label: string; code: string }> = {
  auto: { label: 'Auto', code: '' },
  de: { label: 'Deutsch', code: 'de-DE' },
  en: { label: 'Englisch', code: 'en-US' },
}

type Playback = { child: HookStream<ProcessSpawnChunk, ProcessSpawnResult> | null; generation: number; queue: string[]; active: number }

async function loadSpeakers($: Engine): Promise<Record<string, Speaker>> {
  try {
    const speakers = JSON.parse(await $.fs.read(`${$.plugin.root}/speakers.json`))
    if (!speakers || typeof speakers !== 'object') return {}
    return Object.fromEntries(Object.entries(speakers).filter(([, speaker]) => speaker && typeof speaker === 'object')) as Record<string, Speaker>
  } catch {
    return {}
  }
}

const SPEAKER_FIELDS = ['voice', 'style'] as const

const speakerKey = (name: string, field: (typeof SPEAKER_FIELDS)[number]) => `speaker.${name}.${field}`

async function overrides($: Engine, config: Record<string, Speaker>): Promise<Record<string, Partial<Speaker>>> {
  const entries = await Promise.all(
    Object.keys(config).map(async name => {
      const values = await Promise.all(SPEAKER_FIELDS.map(field => $.store.get(speakerKey(name, field))))
      const changed = SPEAKER_FIELDS.flatMap((field, i) => (typeof values[i] === 'string' ? [[field, values[i]]] : []))
      return [name, Object.fromEntries(changed) as Partial<Speaker>] as const
    }),
  )
  return Object.fromEntries(entries)
}

const merged = (config: Record<string, Speaker>, changed: Record<string, Partial<Speaker>>): Record<string, Speaker> =>
  Object.fromEntries(Object.entries(config).map(([name, speaker]) => [name, { ...speaker, ...changed[name] }]))

async function speakerList($: Engine, config: Record<string, Speaker>) {
  return merged(config, await overrides($, config))
}

async function saveSpeaker($: Engine, config: Record<string, Speaker>, name: string, patch: Partial<Speaker>) {
  for (const field of SPEAKER_FIELDS) {
    if (patch[field] !== undefined) await $.store.set(speakerKey(name, field), patch[field])
  }
  const speakers = await speakerList($, config)
  await setView($, { speakers })
  return speakers[name] as Speaker
}

async function settings($: Engine) {
  const [auto, voice, panel, style, language] = await Promise.all(['auto', 'voice', 'panel', 'style', 'language'].map(key => $.store.get(key)))
  return {
    isAuto: auto === true,
    voice: typeof voice === 'string' && VOICES.includes(voice) ? voice : 'Sulafat',
    isPanelAuto: panel === true,
    style: (typeof style === 'string' && Object.hasOwn(STYLES, style) ? style : 'normal') as Style,
    language: (typeof language === 'string' && Object.hasOwn(LANGUAGES, language) ? language : 'auto') as Language,
  }
}

async function showStatus($: Engine, { isAuto, voice, style, language }: Awaited<ReturnType<typeof settings>>) {
  const mood = style === 'normal' ? '' : ` · ${STYLES[style].label}`
  const lang = language === 'auto' ? '' : ` · ${LANGUAGES[language].label}`
  $.ui.status(`Claude Sprachmodus: ${isAuto ? 'auto' : 'manuell'} · ${voiceLabel(voice)}${mood}${lang}`)
}

async function setView($: Engine, patch: Partial<View>) {
  await update($, view, current => ({ ...current, ...patch }))
}

const STORE_KEYS = { isAuto: 'auto', voice: 'voice', style: 'style', language: 'language', isPanelAuto: 'panel' } as const

async function save($: Engine, patch: Partial<Pick<View, keyof typeof STORE_KEYS>>) {
  for (const [field, value] of Object.entries(patch)) {
    await $.store.set(STORE_KEYS[field as keyof typeof STORE_KEYS], value)
  }
  await setView($, patch)
  await showStatus($, await settings($))
}

async function sync($: Engine, config: Record<string, Speaker>) {
  const [saved, speakers, current] = await Promise.all([settings($), speakerList($, config), read($, view)])
  if (
    (Object.keys(STORE_KEYS) as (keyof typeof STORE_KEYS)[]).every(field => saved[field] === current[field]) &&
    JSON.stringify(speakers) === JSON.stringify(current.speakers)
  )
    return
  await setView($, { ...saved, speakers })
  await showStatus($, saved)
}

const stepped = <T extends string>(list: readonly T[], from: T, delta: number) =>
  list[(list.indexOf(from) + delta + list.length) % list.length] as T

function cancel(playback: Playback) {
  void playback.child?.return({ code: null, signal: 'SIGTERM' })
  playback.child = null
  return ++playback.generation
}

async function stop($: Engine, playback: Playback) {
  playback.queue.length = 0
  const wasPlaying = playback.child !== null
  cancel(playback)
  if (wasPlaying) await setView($, { isPlaying: false, sampling: null })
}

async function speak($: Engine, playback: Playback, config: Record<string, Speaker>, answer: string, sample?: Sample) {
  playback.queue.length = 0
  await playAnswer($, playback, config, answer, sample)
}

function enqueue($: Engine, playback: Playback, config: Record<string, Speaker>, answer: string) {
  playback.queue.push(answer)
  if (playback.active === 0) void playAnswer($, playback, config, playback.queue.shift() as string)
}

async function playAnswer($: Engine, playback: Playback, config: Record<string, Speaker>, answer: string, sample?: Sample) {
  playback.active++
  try {
    await playOnce($, playback, config, answer, sample)
  } finally {
    playback.active--
    const next = playback.active === 0 ? playback.queue.shift() : undefined
    if (next !== undefined) void playAnswer($, playback, config, next)
  }
}

async function playOnce($: Engine, playback: Playback, config: Record<string, Speaker>, answer: string, sample?: Sample) {
  const wasPlaying = playback.child !== null
  const mine = cancel(playback)
  if (wasPlaying) await setView($, { isPlaying: false, sampling: null })
  const [key, { voice: active, style, language }, speakers] = await Promise.all([$.env.get('OPENROUTER_TTS_API_KEY'), settings($), speakerList($, config)])
  if (mine !== playback.generation) return
  const spoken = Object.fromEntries(Object.entries(speakers).map(([name, { say }]) => [name, say && language !== 'en' ? say : name]))
  const input = toChunks(toSpeech(answer, spoken))
    .map(({ speaker, text }) => {
      const fallback = resolve(speaker === undefined ? undefined : speakers[speaker], active, style)
      const styled = STYLES[sample ? (sample.style ?? style) : fallback.style].instructions
      const instructions = language === 'en' ? styled : [styled, GERMAN_PRONUNCIATION].filter(Boolean).join(' ')
      const voice = sample?.voice ?? fallback.voice
      return [isMale(voice) ? 'male' : 'female', voice, instructions, text].join(US)
    })
    .join('\n')
  if (!input) return
  if (!key) {
    $.ui.toast('Vorlesen: OPENROUTER_TTS_API_KEY ist nicht gesetzt')
    return
  }

  const argv = ['bash', `${$.plugin.root}/hooks/speak.sh`, LANGUAGES[language].code]
  const child = $.process.spawn({ argv, input })
  playback.child = child
  await setView($, { isPlaying: true, sampling: sample ?? null })
  let stderr = ''
  try {
    for await (const chunk of child) if (chunk.stream === 'stderr') stderr += chunk.text
    const { code, signal } = await child.result
    const isStopped = code === 143 || signal === 'SIGTERM'
    if (isStopped && playback.child === child) playback.queue.length = 0
    const hint = stderr.match(/^Hinweis: .+$/m)?.[0]
    if (code && !isStopped && playback.child === child) $.ui.toast(`Vorlesen fehlgeschlagen: ${stderr.trim() || `exit ${code}`}`)
    else if (hint && playback.child === child) $.ui.toast(`Vorlesen: ${hint}`)
  } catch (error) {
    if (playback.child === child) $.ui.toast(`Vorlesen fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    if (playback.child === child) {
      playback.child = null
      await setView($, { isPlaying: false, sampling: null })
    }
  }
}

const isCouncilTab = (current: View) => Object.keys(current.speakers).length > 0 && current.tab === 'council'

export const register: Register = on => {
  let answers: string[] = []
  let isFresh = true
  let version = ''
  let config: Record<string, Speaker> = {}
  const playback: Playback = { child: null, generation: 0, queue: [], active: 0 }
  let refresh: { cancel: () => void } | null = null
  const lastAnswer = (isCouncil: boolean) => (isCouncil ? answers.slice(-1) : answers).join('\n\n')

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'speak',
      description: 'Letzte Antwort vorlesen',
      argumentHint: '[auto|voice|style|language|stop|panel [auto]]',
    })
    version = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)).version
    config = await loadSpeakers($)
    const saved = await settings($)
    await setView($, { ...saved, speakers: await speakerList($, config) })
    await showStatus($, saved)
    if (saved.isPanelAuto) void $.ui.open({ id: PANE, title: 'Sprachmodus' })
    refresh?.cancel()
    refresh = $.clock.every(REFRESH_INTERVAL_MILLISECONDS, () => void sync($, config).catch(() => {}))
    return started
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (!e.agentId && e.reason === 'answer' && e.answer) {
      if (isFresh) answers = []
      isFresh = false
      answers.push(e.answer)
      if ((await settings($)).isAuto) void enqueue($, playback, config, e.answer)
    }
    return result
  })

  on('prompt.submit', async ($, e, next) => {
    if (!e.isMeta) {
      isFresh = true
      await stop($, playback)
    }
    return next(e)
  })

  on('command.run', { command: 'speak' }, async ($, e) => {
    const arg = e.args.trim()

    if (arg === 'stop') {
      await stop($, playback)
      return { text: 'Wiedergabe gestoppt.' }
    }
    if (arg === 'auto') {
      const isAuto = !(await settings($)).isAuto
      await save($, { isAuto })
      return { text: isAuto ? 'Antworten werden automatisch vorgelesen.' : 'Vorlesen nur noch mit /speak.' }
    }
    if (arg === 'voice') {
      const voice: Voice = (isMale((await settings($)).voice) ? GROUPS[0] : GROUPS[1]).fallback
      await save($, { voice })
      return { text: `Stimme: ${voiceLabel(voice)}` }
    }
    if (arg === 'style') {
      const style = stepped(STYLE_NAMES, (await settings($)).style, 1)
      await save($, { style })
      return { text: `Stil: ${STYLES[style].label}` }
    }
    if (arg === 'language') {
      const language = stepped(Object.keys(LANGUAGES) as Language[], (await settings($)).language, 1)
      await save($, { language })
      return { text: `Sprache: ${LANGUAGES[language].label}` }
    }
    if (arg === 'panel auto') {
      const isPanelAuto = !(await settings($)).isPanelAuto
      await save($, { isPanelAuto })
      return { text: isPanelAuto ? 'Das Panel öffnet sich beim Start.' : 'Das Panel öffnet sich nicht mehr beim Start.' }
    }
    if (arg === 'panel') {
      const { isPlaced } = await $.ui.open({ id: PANE, title: 'Sprachmodus' })
      return { text: isPlaced ? 'Panel geöffnet.' : 'Das Panel findet gerade keinen Platz.' }
    }
    if (arg) return { text: `Unbekannt: ${arg}. Erlaubt: /speak [auto|voice|style|language|stop|panel [auto]]` }
    const text = lastAnswer(isCouncilTab(await read($, view)))
    if (!text) return { text: 'Noch keine Antwort zum Vorlesen.' }

    void speak($, playback, config, text)
    return { text: 'Lese die letzte Antwort vor.' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const current = await read($, view)

    const play = () => {
      if (current.isPlaying) return stop($, playback)
      const text = lastAnswer(isCouncil)
      if (!text) {
        $.ui.toast('Noch keine Antwort zum Vorlesen')
        return
      }
      void speak($, playback, config, text)
    }

    const isSampling = (speaker?: string) => current.sampling !== null && current.sampling.speaker === speaker

    const pick = async (voice: Voice) => {
      await save($, { voice })
      if (isSampling()) void speak($, playback, config, SAMPLE, { voice })
    }

    const sampleOf = (name: string, speaker: Speaker): Sample => ({ ...resolve(speaker, current.voice, current.style), speaker: name })

    const change = async (name: string, patch: Partial<Speaker>) => {
      const speaker = await saveSpeaker($, config, name, patch)
      if (isSampling(name)) void speak($, playback, config, SAMPLE, sampleOf(name, speaker))
    }

    const isCouncil = isCouncilTab(current)
    const hasSpeakers = Object.keys(current.speakers).length > 0

    const option = (isOn: boolean, label: string) => `${isOn ? '●' : '○'} ${label}`

    const choice = (key: string, isOn: boolean, label: string, onPress: () => void | Promise<void>) => (
      <Button key={key} label={option(isOn, label)} variant={isOn ? 'primary' : 'secondary'} dimColor={!isOn} onPress={onPress} />
    )

    const stepper = <T extends string>(key: string, label: string, list: readonly T[], value: T, onPick: (next: T) => void | Promise<void>) => (
      <Box gap={1}>
        <Button key={`${key}-prev`} label="◂" onPress={() => onPick(stepped(list, value, -1))} />
        <Text>{label}</Text>
        <Button key={`${key}-next`} label="▸" onPress={() => onPick(stepped(list, value, 1))} />
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1} paddingX={1}>
        <Box justifyContent="space-between">
          <Text bold>Claude Sprachmodus</Text>
          <Text dimColor>v{version}</Text>
        </Box>
        {current.isPlaying ? (
          <Text bold color="green">▶ Spricht gerade</Text>
        ) : (
          <Text dimColor>■ Bereit</Text>
        )}
        {hasSpeakers && (
          <Box gap={1}>
            {choice('tab-voice', !isCouncil, 'Vorlesen', () => setView($, { tab: 'voice' }))}
            {choice('tab-council', isCouncil, 'Council', () => setView($, { tab: 'council' }))}
          </Box>
        )}
        {isCouncil ? (
          <Box flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
            <Text dimColor>Sprecher</Text>
            {Object.entries(current.speakers).map(([name, speaker]) => {
              const shown = resolve(speaker, current.voice, current.style)
              return (
                <Box key={`speaker-${name}`} flexDirection="column">
                  <Box justifyContent="space-between">
                    <Text>{name}</Text>
                    <Button key={`speaker-${name}-sample`} label={isSampling(name) ? '■' : '♪'} onPress={() => (isSampling(name) ? stop($, playback) : void speak($, playback, config, SAMPLE, sampleOf(name, speaker)))} />
                  </Box>
                  {stepper(`speaker-${name}-voice`, shown.voice, VOICES, shown.voice, voice => change(name, { voice }))}
                  {stepper(`speaker-${name}-style`, STYLES[shown.style].label, STYLE_NAMES, shown.style, style => change(name, { style }))}
                </Box>
              )
            })}
          </Box>
        ) : (
          <Box flexDirection="column" gap={1}>
            <Box flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
              <Text dimColor>Modus</Text>
              <Box flexDirection="column">
                {choice('manual', !current.isAuto, 'Manuell', () => save($, { isAuto: false }))}
                {choice('auto', current.isAuto, 'Auto', () => save($, { isAuto: true }))}
              </Box>
            </Box>
            <Box flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
              <Box justifyContent="space-between">
                <Text dimColor>Stimme</Text>
                <Button key="voice-sample" label={isSampling() ? '■' : '♪'} onPress={() => (isSampling() ? stop($, playback) : void speak($, playback, config, SAMPLE, { voice: current.voice }))} />
              </Box>
              {GROUPS.map(({ name, title, list, fallback }) => {
                const isOn = isMale(current.voice) === (name === 'male')
                const shown = isOn ? current.voice : fallback
                return (
                  <Box key={name} flexDirection="column">
                    <Text dimColor={!isOn}>{option(isOn, title)}</Text>
                    <Box gap={1}>
                      <Button key={`voice-${name}-prev`} label="◂" onPress={() => pick(stepped(list, shown, -1))} />
                      <Button key={`voice-${name}`} label={shown} variant={isOn ? 'primary' : 'secondary'} dimColor={!isOn} onPress={() => pick(shown)} />
                      <Button key={`voice-${name}-next`} label="▸" onPress={() => pick(stepped(list, shown, 1))} />
                    </Box>
                  </Box>
                )
              })}
            </Box>
            <Box flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
              <Text dimColor>Stil</Text>
              <Box flexDirection="column">
                {STYLE_NAMES.map(name => (
                  choice(`style-${name}`, current.style === name, STYLES[name].label, () => save($, { style: name }))
                ))}
              </Box>
            </Box>
            <Box flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
              <Text dimColor>Sprache</Text>
              <Box flexDirection="column">
                {(Object.keys(LANGUAGES) as Language[]).map(name => (
                  choice(`language-${name}`, current.language === name, LANGUAGES[name].label, () => save($, { language: name }))
                ))}
              </Box>
            </Box>
            <Box flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
              <Text dimColor>Panel</Text>
              {choice('panel-auto', current.isPanelAuto, 'Beim Start öffnen', () => save($, { isPanelAuto: !current.isPanelAuto }))}
            </Box>
          </Box>
        )}
        <Button key="play" label={current.isPlaying ? '■ Stop' : '▶ Vorlesen'} variant="primary" onPress={play} />
      </Box>
    )
  })
}
