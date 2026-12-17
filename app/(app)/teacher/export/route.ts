import { NextResponse, type NextRequest } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getTeacherOverview, type Band } from '@/lib/data/teacher'

function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value)
  // Neutralize spreadsheet formula injection from student-entered text.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user || user.role !== 'teacher') return new NextResponse('Forbidden', { status: 403 })

  const bandParam = request.nextUrl.searchParams.get('band')
  const band = (['C', 'E', 'F'].includes(bandParam ?? '') ? bandParam : null) as Band | null
  const { rows } = await getTeacherOverview(user.id, band)

  const header = [
    'Display name',
    'Username',
    'Band',
    'Game title',
    'Concept fields',
    'Design complete',
    'Prompts complete',
    'Prompts written',
    'Share consent',
    'Public link',
    'Playtest',
    'Status',
    'Feedback received',
    'Last saved',
  ]
  const lines = [header.map(csvCell).join(',')]
  for (const r of rows) {
    lines.push(
      [
        r.displayName,
        r.username,
        r.band,
        r.gameTitle ?? '',
        r.gameId ? `${r.conceptFilled}/${r.conceptTotal}` : '',
        r.designDone ? 'Yes' : 'No',
        r.gameId ? r.promptsDone : '',
        r.gameId ? r.promptsTotal : '',
        r.shareConsent ? 'Yes' : 'No',
        r.publicToken ? 'Active' : '',
        r.playtested ? 'Yes' : 'No',
        r.hidden ? 'Hidden' : r.published ? 'Published' : (r.status ?? 'Not started'),
        r.feedbackReceived,
        r.lastSaved ?? '',
      ]
        .map(csvCell)
        .join(','),
    )
  }

  const date = new Date().toISOString().slice(0, 10)
  return new NextResponse(lines.join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="make-your-own-ion-progress${band ? `-band-${band}` : ''}-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
