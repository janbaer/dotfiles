export type Project = { folder: string; description: string }
export type Question = {
  model: string
  minConfidence: number
  timeoutMs: number
  instructions: string
  criteria: Record<string, string>
}

export const buildRequest = (question: Question, projects: Project[], session: string, prompt: string) => ({
  model: question.model,
  state: `Session project: ${session}\nPrompt: ${prompt}`,
  questions: {
    topic: {
      type: 'choice',
      instructions: question.instructions,
      criteria: { ...Object.fromEntries(projects.map(project => [project.folder, project.description])), ...question.criteria },
    },
  },
})
