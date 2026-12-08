const MAX_CHARS = 4000
const MAX_CHUNK = 280

const line = (text: string) => {
  const plain = text
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'Link')
    .replace(/(\*\*|__|`)/g, '')
    .replace(/(^|\s)[*_]([^*_\s][^*_]*)[*_](?=\s|[.,:;!?]|$)/g, '$1$2')
    .trim()

  return plain && !/[.!?:;,]$/.test(plain) ? `${plain}.` : plain
}

export type Segment = { speaker?: string; text: string }

const escape = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const toSpeech = (markdown: string, speakers: Record<string, string> = {}): Segment[] => {
  const names = Object.keys(speakers)
  const marker = names.length
    ? new RegExp(`^\\s*(?:[-*+]\\s+)?\\*\\*(${names.map(escape).join('|')}):\\*\\*`)
    : null
  const segments: Segment[] = []
  let speaker: string | undefined
  let isInCode = false
  let isInTable = false

  const add = (text: string) => {
    const last = segments.at(-1)
    if (last && last.speaker === speaker) last.text += ` ${text}`
    else segments.push({ speaker, text })
  }

  for (const raw of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(raw)) {
      speaker = undefined
      if (!isInCode) add('Codeblock ausgelassen.')
      isInCode = !isInCode
      continue
    }
    if (isInCode) continue

    if (/^\s*\|/.test(raw)) {
      speaker = undefined
      if (!isInTable) add('Tabelle ausgelassen.')
      isInTable = true
      continue
    }
    isInTable = false

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(raw)) {
      speaker = undefined
      continue
    }
    if (!raw.trim() || /^\s*(#{1,6}\s|[-*+]\s|\d+\.\s)/.test(raw)) speaker = undefined
    const name = marker?.exec(raw)?.[1]
    if (name) speaker = name
    const text = line(name ? raw.replace(`${name}:`, () => `${speakers[name]}:`) : raw)
    if (text) add(text)
  }

  const speech = segments.map(({ text }) => text).join(' ')
  if (speech.length <= MAX_CHARS) return segments

  const limit = cutAt(speech)
  const kept: Segment[] = []
  let used = 0
  for (const segment of segments) {
    if (used >= limit) break
    kept.push({ ...segment, text: segment.text.slice(0, limit - used) })
    used += segment.text.length + 1
  }
  const last = kept[kept.length - 1] as Segment
  last.text += ' Der Rest ist gekürzt.'

  return kept
}

const cutAt = (text: string) => {
  const cut = text.lastIndexOf(' ', MAX_CHARS)
  return cut > 0 ? cut : MAX_CHARS
}

const wrap = (sentence: string) => {
  const pieces: string[] = []
  let rest = sentence
  while (rest.length > MAX_CHUNK) {
    const cut = rest.lastIndexOf(' ', MAX_CHUNK)
    pieces.push(rest.slice(0, cut > 0 ? cut : MAX_CHUNK))
    rest = rest.slice(cut > 0 ? cut + 1 : MAX_CHUNK)
  }
  pieces.push(rest)

  return pieces
}

const pack = (text: string, isFirst: boolean) => {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
    .flatMap(wrap)
  const chunks = isFirst ? sentences.splice(0, 1) : []
  let current = ''
  for (const sentence of sentences) {
    if (current && current.length + sentence.length + 1 > MAX_CHUNK) {
      chunks.push(current)
      current = ''
    }
    current = current ? `${current} ${sentence}` : sentence
  }
  if (current) chunks.push(current)

  return chunks
}

export const toChunks = (segments: Segment[]): Segment[] =>
  segments.flatMap(({ speaker, text }, i) => pack(text, i === 0).map(chunk => ({ speaker, text: chunk })))
