import { CONCEPT_FIELDS, MIN_ANSWERS, MIN_PROMPTS, isPromptSetReady, type Concept } from './constants'

export type ProgressInput = {
  concept: Partial<Concept>
  designConfirmed: boolean
  prompts: { question: string; answerCount: number }[]
  playtested: boolean
  status: string
}

export type GameProgress = {
  conceptFilled: number
  conceptDone: boolean
  designDone: boolean
  promptsDone: number
  promptsTotal: number
  promptsReady: boolean
  playtested: boolean
  published: boolean
  percent: number
  nextStep: 1 | 2 | 3 | 4 | 5
  nextLabel: string
}

export function computeProgress(input: ProgressInput): GameProgress {
  const conceptFilled = CONCEPT_FIELDS.filter((f) => String(input.concept[f.key] ?? '').trim().length > 0).length
  const conceptDone = conceptFilled === CONCEPT_FIELDS.length
  const promptsTotal = input.prompts.length
  const promptsDone = input.prompts.filter((p) => p.question.trim() && p.answerCount >= MIN_ANSWERS).length
  const promptsReady = isPromptSetReady(promptsTotal, promptsDone)
  const published = input.status === 'published'
  const promptsGoal = Math.max(MIN_PROMPTS, promptsTotal)

  const parts = [
    conceptFilled / CONCEPT_FIELDS.length,
    input.designConfirmed ? 1 : 0,
    promptsReady ? 1 : promptsDone / promptsGoal,
    input.playtested ? 1 : 0,
    published ? 1 : 0,
  ]
  const percent = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100)

  let nextStep: GameProgress['nextStep'] = 5
  let nextLabel = published ? 'Update and republish' : 'Publish your game'
  if (!conceptDone) {
    nextStep = 1
    nextLabel = 'Finish your game concept'
  } else if (!input.designConfirmed) {
    nextStep = 2
    nextLabel = 'Design your world'
  } else if (!promptsReady) {
    nextStep = 3
    nextLabel = `Build your prompts (${promptsDone}/${promptsGoal})`
  } else if (!input.playtested) {
    nextStep = 4
    nextLabel = 'Playtest your game'
  }

  return {
    conceptFilled,
    conceptDone,
    designDone: input.designConfirmed,
    promptsDone,
    promptsTotal,
    promptsReady,
    playtested: input.playtested,
    published,
    percent,
    nextStep,
    nextLabel,
  }
}
