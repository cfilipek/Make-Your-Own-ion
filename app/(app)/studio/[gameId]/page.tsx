import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { requireUser } from '@/lib/auth'
import { getGameForEditor } from '@/lib/data/studio'
import { Wizard } from '@/components/wizard/wizard'

export const metadata: Metadata = { title: 'Creation studio' }

export default async function EditGamePage({
  params,
  searchParams,
}: {
  params: Promise<{ gameId: string }>
  searchParams: Promise<{ step?: string }>
}) {
  const user = await requireUser()
  if (user.role === 'teacher') redirect('/teacher')
  const { gameId } = await params
  const { step } = await searchParams

  if (!/^[0-9a-f-]{36}$/i.test(gameId)) notFound()
  const game = await getGameForEditor(gameId, user.id)
  if (!game) notFound()

  const n = Number(step)
  const initialStep = Number.isInteger(n) && n >= 1 && n <= 5 ? n : 1

  return <Wizard game={game} initialStep={initialStep} displayName={user.displayName} band={user.band} />
}
