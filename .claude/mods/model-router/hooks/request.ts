export type Questions = Record<string, { instructions: string; criteria: Record<string, string> }>

export const buildRequest = (model: string, questions: Questions, prompt: string) => ({
  model,
  state: prompt,
  questions: Object.fromEntries(Object.entries(questions).map(([key, question]) => [key, { type: 'choice', ...question }])),
})
