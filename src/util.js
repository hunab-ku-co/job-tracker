const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function fmtDate(iso) {
  if (!iso) return null
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

export function fmtShort(iso) {
  const [, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

// "2026-12-14 09:00-12:00" -> { date, label, key }
export function parseWindow(w) {
  const [date, time = ''] = w.split(' ')
  return { date, time: time.replace('-', '–'), label: `${fmtShort(date)}${time ? ' ' + time.replace('-', '–') : ''}` }
}

export function daysUntil(iso, now = new Date()) {
  const [y, m, d] = iso.split('-').map(Number)
  const target = Date.UTC(y, m - 1, d)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target - today) / 86400000)
}

export const deadlineOf = (a) => a.applicationDeadline || a.deadline || null

const STATUS_RANK = { Interviewing: 0, Preparing: 1, Unconfirmed: 2, Applied: 3 }
const rankOf = (s) => {
  const k = Object.keys(STATUS_RANK).find((x) => (s || '').startsWith(x))
  return k ? STATUS_RANK[k] : 9
}

export function statusClass(s = '') {
  const t = s.toLowerCase()
  if (t.startsWith('interview')) return 'st-interview'
  if (t.startsWith('offer')) return 'st-offer'
  if (t.startsWith('reject') || t.startsWith('withdrawn')) return 'st-closed'
  if (t.startsWith('prepar')) return 'st-prep'
  if (t.startsWith('unconf')) return 'st-unconf'
  return 'st-applied'
}

// Upcoming deadlines first (soonest first), then by status, then company.
export function sortApplications(list, now = new Date()) {
  return [...list].sort((a, b) => {
    const da = deadlineOf(a)
    const db = deadlineOf(b)
    const ua = da && daysUntil(da, now) >= 0
    const ub = db && daysUntil(db, now) >= 0
    if (ua && ub) return da.localeCompare(db)
    if (ua) return -1
    if (ub) return 1
    return rankOf(a.status) - rankOf(b.status) || a.company.localeCompare(b.company)
  })
}

export function upcomingCalls(a, now = new Date()) {
  const out = []
  for (const c of a.contacts || []) {
    for (const w of c.callWindows || []) {
      const p = parseWindow(w)
      if (daysUntil(p.date, now) >= 0) out.push({ ...p, role: c.role, company: c.company })
    }
  }
  return out.sort((x, y) => x.date.localeCompare(y.date))
}

export function nextStep(a, now = new Date()) {
  if (a.nextStep) return a.nextStep
  const parts = []
  const d = deadlineOf(a)
  if (d && /prepar|unconf/i.test(a.status)) parts.push(`Apply by ${fmtDate(d)}`)
  const calls = upcomingCalls(a, now)
  if (calls.length) parts.push(`Call ${calls[0].role} ${calls[0].label}`)
  if (parts.length) return parts.join(' · ')
  if (a.currentStage) return `Current: ${a.currentStage}`
  if (a.process && a.process.length) return `Next: ${a.process[0]}`
  return 'Await response'
}

export function currentStageLabel(a) {
  if (a.currentStage) return a.currentStage
  if (/prepar/i.test(a.status)) return 'Not sent yet'
  if (/unconf/i.test(a.status)) return 'Application not confirmed'
  if (a.process && a.process.length) return 'Awaiting first stage'
  return 'Awaiting response'
}

// Tiny markdown subset for the saved ad texts: #/## headings, - bullets, paragraphs.
export function parseAd(md = '') {
  const blocks = []
  let list = null
  let para = []
  const flushPara = () => { if (para.length) { blocks.push({ t: 'p', text: para.join('\n') }); para = [] } }
  const flushList = () => { if (list) { blocks.push({ t: 'ul', items: list }); list = null } }
  for (const raw of md.split('\n')) {
    const line = raw.trimEnd()
    const h = /^(#{1,4})\s+(.*)$/.exec(line)
    const li = /^\s*[-*•]\s+(.*)$/.exec(line)
    if (h) { flushPara(); flushList(); blocks.push({ t: 'h', text: h[2] }) }
    else if (li) { flushPara(); (list ||= []).push(li[1]) }
    else if (!line.trim()) { flushPara(); flushList() }
    else { flushList(); para.push(line) }
  }
  flushPara(); flushList()
  return blocks
}
