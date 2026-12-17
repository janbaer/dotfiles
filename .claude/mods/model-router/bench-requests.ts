import { buildRequest } from './hooks/request'

const read = (name: string) => Bun.file(`${import.meta.dir}/${name}`)
const questions = await read('criteria.json').json()

for (const line of (await read('dataset.jsonl').text()).split('\n').filter(Boolean)) {
  console.log(JSON.stringify(buildRequest(Bun.argv[2], questions, JSON.parse(line).prompt)))
}
