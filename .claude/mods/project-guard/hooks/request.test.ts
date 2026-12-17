import { expect, test } from 'claude-code/testing'
import { buildRequest } from './request'

test('offers the projects in list order, then the other choices', () => {
  const question = { model: 'm', minConfidence: 0.6, timeoutMs: 3000, instructions: 'i', criteria: { message: 'c', general: 'd' } }
  const projects = [
    { folder: 'n8n', description: 'a' },
    { folder: 'dotfiles', description: 'b' },
  ]
  const request = JSON.stringify(buildRequest(question, projects, 'dotfiles', 'hi'))
  expect(request).toContain('"criteria":{"n8n":"a","dotfiles":"b","message":"c","general":"d"}')
})
