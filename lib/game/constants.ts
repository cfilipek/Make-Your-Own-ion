export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const
export type Rarity = (typeof RARITIES)[number]

export const RARITY_POINTS: Record<Rarity, number> = {
  common: 10,
  uncommon: 30,
  rare: 60,
  epic: 85,
  legendary: 100,
}

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
}

export const PROMPT_COUNT = 7
export const MIN_PROMPTS = 3
export const MIN_ANSWERS = 5
export const MAX_ANSWERS = 15
export const MAX_ALIASES = 6
export const ROUND_SECONDS = 25
export const MAX_SCORE = PROMPT_COUNT * RARITY_POINTS.legendary
export const MAX_GAMES_PER_STUDENT = 3

export const PROGRESSIONS = [
  { id: 'descending', label: 'Descending deeper' },
  { id: 'climbing', label: 'Climbing higher' },
  { id: 'traveling', label: 'Traveling farther' },
  { id: 'growing', label: 'Growing larger' },
  { id: 'collecting', label: 'Collecting objects' },
  { id: 'energy', label: 'Filling an energy meter' },
] as const
export type Progression = (typeof PROGRESSIONS)[number]['id']

export type Concept = {
  title: string
  tagline: string
  topic: string
  audience: string
  description: string
}

export type Design = {
  preset: string
  primary: string
  secondary: string
  background: string
  icon: string
  environment: string
  progression: Progression
  avatar: string
  scoringUnit: string
  tiers: string[]
}

export const EMPTY_CONCEPT: Concept = {
  title: '',
  tagline: '',
  topic: '',
  audience: '',
  description: '',
}

export const CONCEPT_FIELDS: { key: keyof Concept; label: string; help: string; long?: boolean; max: number }[] = [
  { key: 'title', label: 'Game title', help: 'Try ending it in -ion, like Galaxillion or Minecillion.', max: 60 },
  { key: 'tagline', label: 'Tagline', help: 'One short line that sells your game.', max: 120 },
  { key: 'topic', label: 'Topic or theme', help: 'What are players naming? Planets, snacks, sneakers...', max: 80 },
  { key: 'audience', label: 'Target audience', help: 'Who is this game for? Be specific.', max: 120 },
  { key: 'description', label: 'Short game description', help: 'Two or three sentences about how your game feels.', long: true, max: 500 },
]

export function isPromptSetReady(total: number, complete: number): boolean {
  return total >= MIN_PROMPTS && total <= PROMPT_COUNT && complete === total
}

export const TITLE_EXAMPLES = ['Hydrillion', 'Minecillion', 'Snackillion', 'Galaxillion']

export type ThemePreset = {
  id: string
  label: string
  primary: string
  secondary: string
  background: string
  icon: string
  avatar: string
  environment: string
  progression: Progression
  scoringUnit: string
  scenery: string[]
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'ocean', label: 'Ocean', primary: '#22D3EE', secondary: '#38BDF8', background: '#062A43', icon: '🌊', avatar: '🤿', environment: 'Open ocean', progression: 'descending', scoringUnit: 'meters', scenery: ['🐠', '🪸', '🐙', '🦈', '🐋'] },
  { id: 'space', label: 'Outer space', primary: '#A78BFA', secondary: '#F0ABFC', background: '#0B0B24', icon: '🪐', avatar: '🚀', environment: 'Deep space', progression: 'traveling', scoringUnit: 'light-years', scenery: ['⭐', '🌙', '☄️', '🛰️', '🌌'] },
  { id: 'mine', label: 'Underground mine', primary: '#F59E0B', secondary: '#A3A3A3', background: '#1C1410', icon: '⛏️', avatar: '👷', environment: 'Crystal mine', progression: 'descending', scoringUnit: 'gems', scenery: ['🪨', '💎', '🔦', '🪙', '🌋'] },
  { id: 'forest', label: 'Forest', primary: '#4ADE80', secondary: '#A3E635', background: '#0C2116', icon: '🌲', avatar: '🦊', environment: 'Ancient forest', progression: 'climbing', scoringUnit: 'leaves', scenery: ['🍄', '🌿', '🦉', '🌳', '🦌'] },
  { id: 'city', label: 'City', primary: '#FB7185', secondary: '#FACC15', background: '#141826', icon: '🏙️', avatar: '🛹', environment: 'Neon city', progression: 'climbing', scoringUnit: 'floors', scenery: ['🚕', '🏢', '🚦', '🌃', '🏗️'] },
  { id: 'arena', label: 'Sports arena', primary: '#34D399', secondary: '#FBBF24', background: '#0F1F1A', icon: '🏟️', avatar: '🏃', environment: 'Championship arena', progression: 'traveling', scoringUnit: 'yards', scenery: ['⚽', '🏀', '🏈', '🎽', '🏆'] },
  { id: 'arcade', label: 'Arcade', primary: '#8B5CF6', secondary: '#22D3EE', background: '#0B1026', icon: '🕹️', avatar: '👾', environment: 'Retro arcade', progression: 'energy', scoringUnit: 'tokens', scenery: ['🎮', '🪙', '🎯', '🎰', '💥'] },
  { id: 'garden', label: 'Garden', primary: '#F472B6', secondary: '#86EFAC', background: '#1A1424', icon: '🌷', avatar: '🌱', environment: 'Secret garden', progression: 'growing', scoringUnit: 'petals', scenery: ['🌻', '🐝', '🦋', '🌼', '🍓'] },
  { id: 'food', label: 'Food', primary: '#F59E0B', secondary: '#F472B6', background: '#1F1235', icon: '🍿', avatar: '🛒', environment: 'Snack aisle', progression: 'collecting', scoringUnit: 'crumbs', scenery: ['🍕', '🍩', '🌮', '🍪', '🧁'] },
  { id: 'minimal', label: 'Minimalist', primary: '#E5E7EB', secondary: '#9CA3AF', background: '#111111', icon: '◼️', avatar: '⚪', environment: 'Blank canvas', progression: 'energy', scoringUnit: 'points', scenery: ['▫️', '▪️', '◽', '◾', '⬜'] },
]

export const DEFAULT_TIERS = ['Rookie', 'Explorer', 'Adventurer', 'Champion', 'Legend']

export function presetById(id: string | undefined): ThemePreset {
  return THEME_PRESETS.find((p) => p.id === id) ?? THEME_PRESETS[6]
}

export function designFromPreset(preset: ThemePreset, tiers = DEFAULT_TIERS): Design {
  return {
    preset: preset.id,
    primary: preset.primary,
    secondary: preset.secondary,
    background: preset.background,
    icon: preset.icon,
    environment: preset.environment,
    progression: preset.progression,
    avatar: preset.avatar,
    scoringUnit: preset.scoringUnit,
    tiers: [...tiers],
  }
}

export function normalizeDesign(raw: Partial<Design> | null | undefined): Design {
  const base = designFromPreset(presetById(raw?.preset))
  const tiers = Array.isArray(raw?.tiers) && raw.tiers.length === 5 ? raw.tiers.map(String) : base.tiers
  return { ...base, ...(raw ?? {}), tiers } as Design
}

export function normalizeConcept(raw: Partial<Concept> | null | undefined): Concept {
  return { ...EMPTY_CONCEPT, ...(raw ?? {}) }
}

export function tierIndexForScore(score: number): number {
  const pct = score / MAX_SCORE
  if (pct >= 0.8) return 4
  if (pct >= 0.6) return 3
  if (pct >= 0.4) return 2
  if (pct >= 0.2) return 1
  return 0
}

export const PLAYTEST_CHECKLIST = [
  'Are my instructions understandable?',
  'Are my prompts clear?',
  'Are my accepted answers accurate?',
  'Do my rarity values make sense?',
  'Does my visual design match my theme?',
]

export const PUBLISH_CHECKLIST = [
  'My game is school-appropriate and respectful.',
  'All content and prompts are my own work.',
  'I fixed the problems I found while playtesting.',
  'My title, tagline and theme match each other.',
  'I am ready for classmates to play and give feedback.',
]
