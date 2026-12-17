'use client'

import { useState } from 'react'
import { GameEngine } from '@/components/game/game-engine'
import { FeedbackForm, type ExistingFeedback } from './feedback-form'
import type { Design } from '@/lib/game/constants'

export function PlayClient({
  gameId,
  title,
  tagline,
  design,
  mode,
  canGiveFeedback,
  hasCompleted,
  existingFeedback,
  promptCount,
}: {
  promptCount?: number
  gameId: string
  title: string
  tagline: string
  design: Design
  mode: 'published' | 'preview'
  canGiveFeedback: boolean
  hasCompleted: boolean
  existingFeedback: ExistingFeedback
}) {
  const [completed, setCompleted] = useState(hasCompleted)
  return (
    <div className="flex flex-col gap-8">
      <GameEngine
        gameId={gameId}
        mode={mode}
        title={title}
        tagline={tagline}
        design={design}
        promptCount={promptCount}
        onFinished={() => setCompleted(true)}
      />
      {canGiveFeedback && completed ? <FeedbackForm gameId={gameId} title={title} existing={existingFeedback} /> : null}
      {canGiveFeedback && !completed ? (
        <p className="text-sm text-muted-foreground">Finish the game to leave feedback for the creator.</p>
      ) : null}
    </div>
  )
}
