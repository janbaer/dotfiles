import { expect, test } from 'claude-code/testing'
import { toChunks, toSpeech } from './spoken'

const speechText = (markdown: string, speakers?: Record<string, string>) =>
  toSpeech(markdown, speakers)
    .map(({ text }) => text)
    .join(' ')

const chunkTexts = (text: string) => toChunks([{ text }]).map(chunk => chunk.text)

const COUNCIL_SPEAKERS = { Developer: 'Developer', Security: 'Security' }

test('drops code blocks and tables, keeps the prose', () => {
  const answer = [
    '## Ergebnis',
    '',
    'Der Build ist **grün**.',
    '',
    '```bash',
    'nix build .#foo',
    '```',
    '',
    '| Modell | Preis |',
    '| --- | --- |',
    '| Gemini | 0,50 |',
    '',
    '- Eintrag in `user-settings.json`',
  ].join('\n')

  expect(speechText(answer)).toBe(
    'Ergebnis. Der Build ist grün. Codeblock ausgelassen. Tabelle ausgelassen. Eintrag in user-settings.json.',
  )
})

test('reads link text, not URLs', () => {
  expect(speechText('Siehe [die Doku](https://openrouter.ai/docs) und https://example.com/x')).toBe(
    'Siehe die Doku und Link.',
  )
})

test('cuts long answers at a word boundary', () => {
  const speech = speechText('wort '.repeat(2000))

  expect(speech.endsWith('wort Der Rest ist gekürzt.')).toBe(true)
  expect(speech.length).toBeLessThan(4100)
})

test('cuts a long text without spaces at the limit, not one character short', () => {
  const speech = speechText('a'.repeat(5000))

  expect(speech.startsWith('a'.repeat(4000))).toBe(true)
  expect(speech.endsWith(' Der Rest ist gekürzt.')).toBe(true)
})

test('the first sentence is a chunk of its own, the rest is packed', () => {
  const sentence = 'Das ist ein Satz mit einigem Inhalt.'
  const chunks = chunkTexts(Array(20).fill(sentence).join(' '))

  expect(chunks[0]).toBe(sentence)
  expect(chunks.length).toBe(4)
  expect(chunks.every(chunk => chunk.length <= 280)).toBe(true)
  expect(chunks.join(' ')).toBe(Array(20).fill(sentence).join(' '))
})

test('a sentence without a stop is wrapped at a word boundary', () => {
  const chunks = chunkTexts('wort '.repeat(200).trim())

  expect(chunks.length).toBeGreaterThan(1)
  expect(chunks.every(chunk => chunk.length <= 280 && !chunk.startsWith(' '))).toBe(true)
  expect(chunks.join(' ')).toBe('wort '.repeat(200).trim())
})

test('nothing to say gives no chunks', () => {
  expect(toChunks(toSpeech(''))).toEqual([])
})

const COUNCIL = [
  'Ziel: Die Frage klären.',
  '',
  '**Developer:** Das geht einfach. Es braucht eine Zeile.',
  '',
  '- **Security:** Das ist riskant.',
  '- **Ziel:** kein Sprecher.',
  '',
  '**Stand:** noch offen.',
].join('\n')

test('a configured marker starts a speaker, also after a list marker, until the paragraph ends', () => {
  expect(toSpeech(COUNCIL, COUNCIL_SPEAKERS)).toEqual([
    { speaker: undefined, text: 'Ziel: Die Frage klären.' },
    { speaker: 'Developer', text: 'Developer: Das geht einfach. Es braucht eine Zeile.' },
    { speaker: 'Security', text: 'Security: Das ist riskant.' },
    { speaker: undefined, text: 'Ziel: kein Sprecher. Stand: noch offen.' },
  ])
})

test('another configured marker ends the speaker even without a blank line', () => {
  expect(toSpeech('**Developer:** Eins.\n**Security:** Zwei.', COUNCIL_SPEAKERS).map(({ speaker }) => speaker)).toEqual([
    'Developer',
    'Security',
  ])
})

test('a heading ends the speaker of the paragraph before it', () => {
  expect(toSpeech('**Developer:** Eins.\n## Fazit\nZwei.', COUNCIL_SPEAKERS)).toEqual([
    { speaker: 'Developer', text: 'Developer: Eins.' },
    { speaker: undefined, text: 'Fazit. Zwei.' },
  ])
})

test('an unmarked list item does not inherit the speaker of its sibling', () => {
  expect(toSpeech('- **Security:** Riskant.\n- Nur ein Punkt.\n1. Und noch einer.', COUNCIL_SPEAKERS)).toEqual([
    { speaker: 'Security', text: 'Security: Riskant.' },
    { speaker: undefined, text: 'Nur ein Punkt. Und noch einer.' },
  ])
})

test('a thematic break, a code block or a table ends the speaker', () => {
  expect(toSpeech('**Security:** Riskant.\n---\nWeiter.', COUNCIL_SPEAKERS)).toEqual([
    { speaker: 'Security', text: 'Security: Riskant.' },
    { speaker: undefined, text: 'Weiter.' },
  ])
  expect(toSpeech('- **Security:** Riskant.\n    ***\n    Weiter.', COUNCIL_SPEAKERS)).toEqual([
    { speaker: 'Security', text: 'Security: Riskant.' },
    { speaker: undefined, text: 'Weiter.' },
  ])
  for (const rule of ['___', '_ _ _', '* * *']) {
    expect(toSpeech(`**Security:** Riskant.\n${rule}\nWeiter.`, COUNCIL_SPEAKERS)).toEqual([
      { speaker: 'Security', text: 'Security: Riskant.' },
      { speaker: undefined, text: 'Weiter.' },
    ])
  }
  expect(toSpeech('**Security:** Riskant.\n```\nx\n```\nWeiter.', COUNCIL_SPEAKERS)).toEqual([
    { speaker: 'Security', text: 'Security: Riskant.' },
    { speaker: undefined, text: 'Codeblock ausgelassen. Weiter.' },
  ])
  expect(toSpeech('**Security:** Riskant.\n| a |\nWeiter.', COUNCIL_SPEAKERS)).toEqual([
    { speaker: 'Security', text: 'Security: Riskant.' },
    { speaker: undefined, text: 'Tabelle ausgelassen. Weiter.' },
  ])
})

test('a continuation line keeps the speaker', () => {
  expect(toSpeech('**Developer:** Eins\nzwei.', COUNCIL_SPEAKERS)).toEqual([{ speaker: 'Developer', text: 'Developer: Eins. zwei.' }])
})

test('without configured speakers every bold label is plain text', () => {
  expect(toSpeech(COUNCIL)).toHaveLength(1)
  expect(speechText('**Developer:** Hallo.', { Security: 'Security' })).toBe('Developer: Hallo.')
})

test('no chunk mixes two speakers', () => {
  const chunks = toChunks(toSpeech(COUNCIL, COUNCIL_SPEAKERS))

  expect(chunks.map(({ speaker, text }) => [speaker, text])).toEqual([
    [undefined, 'Ziel: Die Frage klären.'],
    ['Developer', 'Developer: Das geht einfach. Es braucht eine Zeile.'],
    ['Security', 'Security: Das ist riskant.'],
    [undefined, 'Ziel: kein Sprecher. Stand: noch offen.'],
  ])
})

test('the length limit applies across all speakers', () => {
  const answer = ['**Developer:** ' + 'wort '.repeat(500), '**Security:** ' + 'wort '.repeat(500)].join('\n\n')
  const result = toSpeech(answer, COUNCIL_SPEAKERS)

  expect(result.map(({ speaker }) => speaker)).toEqual(['Developer', 'Security'])
  expect(result.map(({ text }) => text).join(' ').length).toBeLessThan(4100)
  expect(result.at(-1)?.text.endsWith('wort Der Rest ist gekürzt.')).toBe(true)
})

test('a speaker is announced by its spoken name, the segment keeps the marker name', () => {
  const speakers = { Developer: 'Entwickler' }

  expect(toSpeech('**Developer:** Ja.', speakers)).toEqual([{ speaker: 'Developer', text: 'Entwickler: Ja.' }])
  expect(toSpeech('- **Developer:** Ja.\n\nDeveloper: bleibt.', speakers).map(({ text }) => text)).toEqual(['Entwickler: Ja.', 'Developer: bleibt.'])
})
