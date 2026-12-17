import { expect, test } from 'claude-code/testing'
import { buildRequest } from './request'

test('keeps the questions and choices in file order', () => {
  const questions = {
    model: { instructions: 'i', criteria: { sonnet: 'a', opus: 'b', fable: 'c' } },
    effort: { instructions: 'j', criteria: { low: 'd', high: 'e' } },
  }
  expect(JSON.stringify(buildRequest('m', questions, 'hi').questions)).toBe(
    '{"model":{"type":"choice","instructions":"i","criteria":{"sonnet":"a","opus":"b","fable":"c"}},' +
      '"effort":{"type":"choice","instructions":"j","criteria":{"low":"d","high":"e"}}}',
  )
})
