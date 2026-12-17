import { buildRequest } from './hooks/request'

const read = (name: string) => Bun.file(`${import.meta.dir}/${name}`)
const question = await read('question.json').json()
const projects = await read('projects.json').json()

for (const line of (await read('dataset.jsonl').text()).split('\n').filter(Boolean)) {
  const { session, prompt } = JSON.parse(line)
  console.log(JSON.stringify(buildRequest({ ...question, model: Bun.argv[2] }, projects, session, prompt)))
}
