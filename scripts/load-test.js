// k6 load test: simulates students browsing the arcade and loading the
// Snackillion play page with an authenticated session cookie.
//
//   k6 run -e BASE_URL=https://your-site.netlify.app -e COOKIE="sb-...=..." -e VUS=100 scripts/load-test.js
//
// Get COOKIE by logging in as a test student in Chrome and copying the
// sb-<project>-auth-token cookie(s) from DevTools > Application > Cookies.
import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE = __ENV.BASE_URL || 'http://localhost:3000'
const VUS = Number(__ENV.VUS || 100)

export const options = {
  stages: [
    { duration: '30s', target: Math.round(VUS / 3) },
    { duration: '1m', target: VUS },
    { duration: '2m', target: VUS },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1500'],
  },
}

const params = { headers: { Cookie: __ENV.COOKIE || '' }, redirects: 0 }

export default function () {
  const pages = ['/dashboard', '/arcade', '/play/snackillion', '/studio']
  for (const p of pages) {
    const res = http.get(`${BASE}${p}`, params)
    check(res, { [`${p} ok`]: (r) => r.status === 200 })
    sleep(1 + Math.random() * 2)
  }
}
