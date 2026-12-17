import type { Rarity } from './constants'

export type ExamplePrompt = { question: string; category: string; answers: [string, Rarity][] }

// Demonstration only. Published games must use the student's own prompts.
export const EXAMPLE_PROMPTS: ExamplePrompt[] = [
  {
    question: 'Name a fruit that is commonly red.',
    category: 'Food',
    answers: [
      ['Apple', 'common'],
      ['Strawberry', 'uncommon'],
      ['Cherry', 'rare'],
      ['Raspberry', 'epic'],
      ['Red currant', 'legendary'],
    ],
  },
  {
    question: 'Name an animal that lives in the ocean.',
    category: 'Ocean',
    answers: [
      ['Shark', 'common'],
      ['Dolphin', 'common'],
      ['Octopus', 'uncommon'],
      ['Manta ray', 'rare'],
      ['Narwhal', 'epic'],
      ['Vampire squid', 'legendary'],
    ],
  },
  {
    question: 'Name a planet in our solar system.',
    category: 'Space',
    answers: [
      ['Earth', 'common'],
      ['Mars', 'common'],
      ['Saturn', 'uncommon'],
      ['Neptune', 'rare'],
      ['Uranus', 'epic'],
      ['Mercury', 'legendary'],
    ],
  },
  {
    question: 'Name a sport played with a ball.',
    category: 'Sports',
    answers: [
      ['Soccer', 'common'],
      ['Basketball', 'common'],
      ['Volleyball', 'uncommon'],
      ['Water polo', 'rare'],
      ['Lacrosse', 'epic'],
      ['Sepak takraw', 'legendary'],
    ],
  },
]

export const RESERVED_QUESTIONS = [
  ...EXAMPLE_PROMPTS.map((p) => p.question),
  'Name a crunchy snack that comes in a bag.',
  'Name a topping you might put on a pizza.',
  'Name a flavor of ice cream.',
  'Name a food that is commonly served on a stick.',
  'Name a dip for chips or veggies.',
  'Name a sweet treat you might find at a bakery.',
]
