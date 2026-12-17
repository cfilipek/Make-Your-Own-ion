import { RARITIES, type Rarity } from '@/lib/game/constants'
import type { EditorPrompt } from '@/lib/data/studio'
import type { PromptInput } from '@/lib/game/prompts'

export type DraftAnswer = { key: string; answer: string; rarity: Rarity; aliasesText: string }
export type DraftPrompt = { key: string; question: string; category: string; hint: string; answers: DraftAnswer[] }

export const newKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)

export function newAnswer(rarity: Rarity = 'common'): DraftAnswer {
  return { key: newKey(), answer: '', rarity, aliasesText: '' }
}

export function newPrompt(): DraftPrompt {
  return { key: newKey(), question: '', category: '', hint: '', answers: RARITIES.map((r) => newAnswer(r)) }
}

export function toDraftPrompts(prompts: EditorPrompt[]): DraftPrompt[] {
  return prompts.map((p) => ({
    key: p.key,
    question: p.question,
    category: p.category,
    hint: p.hint,
    answers: p.answers.map((a) => ({ key: a.key, answer: a.answer, rarity: a.rarity, aliasesText: a.aliases.join(', ') })),
  }))
}

export function splitAliases(text: string): string[] {
  return text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function toPromptInput(prompts: DraftPrompt[]): PromptInput[] {
  return prompts.map((p) => ({
    question: p.question,
    category: p.category,
    hint: p.hint,
    answers: p.answers.map((a) => ({ answer: a.answer, rarity: a.rarity, aliases: splitAliases(a.aliasesText) })),
  }))
}

export function clonePrompt(p: DraftPrompt): DraftPrompt {
  return { ...p, key: newKey(), answers: p.answers.map((a) => ({ ...a, key: newKey() })) }
}
