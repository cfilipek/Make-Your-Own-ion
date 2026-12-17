import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login', request.url))

  const base = () => supabase.from('games').select('slug', { count: 'exact' }).eq('status', 'published').eq('hidden', false)
  const { count } = await base().limit(1)
  if (!count) return NextResponse.redirect(new URL('/arcade', request.url))

  const offset = Math.floor(Math.random() * count)
  const { data } = await base().order('id').range(offset, offset)
  const slug = data?.[0]?.slug
  return NextResponse.redirect(new URL(slug ? `/play/${slug}` : '/arcade', request.url))
}
