import { MAX_ALIASES, MAX_ANSWERS, MIN_ANSWERS, PROMPT_COUNT, RARITIES, type Rarity } from './constants'
import { cleanText, normalizeAnswer } from './normalize'

export type PromptInput = {
  question: string
  category: string
  hint: string
  answers: { answer: string; rarity: Rarity; aliases: string[] }[]
}

export type PromptIssues = {
  uniqueAnswers: number
  duplicates: string[]
  aliasConflicts: string[]
  missingQuestion: boolean
  complete: boolean
}

export function checkPrompt(p: PromptInput): PromptIssues {
  const seen = new Map<string, string>()
  const duplicates: string[] = []
  for (const a of p.answers) {
    const n = normalizeAnswer(a.answer)
    if (!n) continue
    if (seen.has(n)) duplicates.push(a.answer.trim())
    else seen.set(n, a.answer.trim())
  }

  const aliasOwner = new Map<string, string>()
  const aliasConflicts: string[] = []
  for (const a of p.answers) {
    const owner = normalizeAnswer(a.answer)
    if (!owner) continue
    for (const alias of a.aliases) {
      const n = normalizeAnswer(alias)
      if (!n || n === owner) continue
      if ((seen.has(n) && n !== owner) || (aliasOwner.has(n) && aliasOwner.get(n) !== owner)) {
        aliasConflicts.push(alias.trim())
      } else {
        aliasOwner.set(n, owner)
      }
    }
  }

  const missingQuestion = !p.question.trim()
  const uniqueAnswers = seen.size
  return {
    uniqueAnswers,
    duplicates,
    aliasConflicts,
    missingQuestion,
    complete: !missingQuestion && uniqueAnswers >= MIN_ANSWERS,
  }
}

export type PromptPayload = {
  question: string
  category: string
  hint: string
  answers: { answer: string; normalized: string; rarity: Rarity; aliases: { alias: string; normalized: string }[] }[]
}

// Produces a clean, conflict-free payload for the save RPC. Duplicate answers
// and conflicting aliases are dropped (the editor warns about them first).
export function toPromptPayload(input: unknown): PromptPayload[] {
  if (!Array.isArray(input)) return []
  return input.slice(0, PROMPT_COUNT).map((raw) => {
    const p = (raw ?? {}) as Partial<PromptInput>
    const answers: PromptPayload['answers'] = []
    const answerNorms = new Set<string>()
    const rawAnswers = Array.isArray(p.answers) ? p.answers.slice(0, MAX_ANSWERS) : []

    for (const a of rawAnswers) {
      const answer = cleanText(a?.answer, 60).trim()
      const normalized = normalizeAnswer(answer)
      if (!answer || !normalized || answerNorms.has(normalized)) continue
      answerNorms.add(normalized)
      const rarity = (RARITIES as readonly string[]).includes(a?.rarity as string) ? (a.rarity as Rarity) : 'common'
      answers.push({ answer, normalized, rarity, aliases: [] })
    }

    const aliasNorms = new Set<string>()
    rawAnswers.forEach((a) => {
      const owner = answers.find((x) => x.normalized === normalizeAnswer(cleanText(a?.answer, 60)))
      if (!owner || owner.aliases.length > 0) return
      const aliases = Array.isArray(a?.aliases) ? a.aliases.slice(0, MAX_ALIASES) : []
      for (const al of aliases) {
        const alias = cleanText(al, 60).trim()
        const normalized = normalizeAnswer(alias)
        if (!alias || !normalized || answerNorms.has(normalized) || aliasNorms.has(normalized)) continue
        aliasNorms.add(normalized)
        owner.aliases.push({ alias, normalized })
      }
    })

    return {
      question: cleanText(p.question, 200).trim(),
      category: cleanText(p.category, 40).trim(),
      hint: cleanText(p.hint, 120).trim(),
      answers,
    }
  })
}
