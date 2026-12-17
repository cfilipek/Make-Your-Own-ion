// Local development seed: creates one teacher, Band C/E/F classes and two
// students so you can test the full workflow. Never run against production.
//
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SEED_PASSWORD=... node scripts/seed-dev.mjs
//
import { randomUUID, randomInt } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

if (process.env.NODE_ENV === 'production' || process.env.CONTEXT === 'production') {
  console.error('Refusing to seed a production environment.')
  process.exit(1)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const password = process.env.SEED_PASSWORD
if (!url || !key || !password || password.length < 12) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SEED_PASSWORD (12+ chars).')
  process.exit(1)
}

const admin = createClient(url, key, { auth: { persistSession: false } })
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

async function account(username, displayName, role, classId) {
  const { data: existing } = await admin.from('auth_identities').select('user_id').eq('username', username).maybeSingle()
  if (existing) return existing.user_id
  const email = `${randomUUID()}@accounts.makeyourownion.app`
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { role } })
  if (error) throw error
  const id = data.user.id
  await admin.from('profiles').insert({ id, username, display_name: displayName, role, class_id: classId })
  await admin.from('auth_identities').insert({ user_id: id, username, auth_email: email })
  if (classId) await admin.from('class_memberships').insert({ class_id: classId, user_id: id })
  return id
}

const teacherId = await account('dev_teacher', 'Dev Teacher', 'teacher', null)
const classes = {}
for (const band of ['C', 'E', 'F']) {
  const { data: found } = await admin.from('classes').select('id, join_code').eq('teacher_id', teacherId).eq('band', band).maybeSingle()
  if (found) {
    classes[band] = found
    continue
  }
  const { data, error } = await admin
    .from('classes')
    .insert({ name: `Dev Band ${band}`, band, join_code: code(), teacher_id: teacherId })
    .select('id, join_code')
    .single()
  if (error) throw error
  classes[band] = data
}
await account('dev_student_c', 'Student C', 'student', classes.C.id)
await account('dev_student_e', 'Student E', 'student', classes.E.id)

console.log('Seeded. Log in as dev_teacher, dev_student_c or dev_student_e with SEED_PASSWORD.')
console.log('Join codes:', Object.fromEntries(Object.entries(classes).map(([b, c]) => [b, c.join_code])))
