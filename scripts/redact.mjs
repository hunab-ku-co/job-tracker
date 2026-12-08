#!/usr/bin/env node
// Repeatable redaction: reads raw application data + job ad texts from an input
// directory (kept OUTSIDE this repo) and writes a redacted copy to src/data.
//
//   node scripts/redact.mjs --in /path/to/raw-data [--names-file /path/names.txt]
//
// Input dir layout:  applications.json, study.json, job-ads/*.md
// Names to scrub are collected automatically from contacts[].name, plus any
// extra names (one per line) from --names-file or the REDACT_NAMES env var
// (comma separated). Never commit the raw input or the names file.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(here, '..', 'src', 'data')

const args = process.argv.slice(2)
const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null }
const inDir = arg('--in')
if (!inDir) { console.error('usage: node scripts/redact.mjs --in <raw-data-dir> [--names-file <file>]'); process.exit(2) }

const apps = JSON.parse(fs.readFileSync(path.join(inDir, 'applications.json'), 'utf8'))
const study = JSON.parse(fs.readFileSync(path.join(inDir, 'study.json'), 'utf8'))

// ---- names ----
const names = new Set()
for (const a of apps) for (const c of a.contacts || []) if (c.name) names.add(c.name)
const nf = arg('--names-file')
if (nf) for (const l of fs.readFileSync(nf, 'utf8').split('\n')) if (l.trim()) names.add(l.trim())
if (process.env.REDACT_NAMES) for (const n of process.env.REDACT_NAMES.split(',')) if (n.trim()) names.add(n.trim())
const tokens = new Set()
for (const n of names) for (const t of n.split(/\s+/)) if (t.length >= 3) tokens.add(t)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const nameRe = tokens.size ? new RegExp(`\\b(?:${[...tokens].map(esc).join('|')})\\p{L}*`, 'giu') : null

// ---- phones ----
const phoneRes = [
  /\+\d[\d\s().-]{6,}\d/g,                 // international format
  /\b0\d{1,2}[\s-]?\d{3}[\s-]?\d{2,4}\b/g,  // national mobile format
  /\b\d{2,3}[\s-]\d{3}[\s-]\d{3,4}\b/g,
]

export function redactText(text) {
  let t = text
  for (const re of phoneRes) t = t.replace(re, '[phone removed]')
  if (nameRe) t = t.replace(nameRe, '[name removed]').replace(/(\[name removed\])(\s+\[name removed\])+/g, '$1')
  return t
}

// Drop pasted-by / saved-on metadata lines and the duplicated title line.
function cleanAd(md) {
  const lines = md.split('\n')
  const out = []
  let seenTitle = false
  for (const l of lines) {
    if (!seenTitle && /^#\s/.test(l)) { seenTitle = true; continue }
    if (/^(Source|Saved|Location):/i.test(l) && out.filter(Boolean).length === 0) continue
    out.push(l)
  }
  return redactText(out.join('\n')).replace(/^\s+/, '').trimEnd() + '\n'
}

const ads = {}
const outApps = apps.map((a, i) => {
  const id = a.id || `${a.company}-${a.role}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const { jobAdFile, contacts, ...rest } = a
  if (jobAdFile) ads[id] = cleanAd(fs.readFileSync(path.join(inDir, jobAdFile), 'utf8'))
  const safeContacts = (contacts || []).map((c) => {
    const { name, phone, ...keep } = c
    return JSON.parse(redactText(JSON.stringify({ ...keep, company: a.company })))
  })
  const clean = JSON.parse(redactText(JSON.stringify(rest)))
  return { ...clean, id, contacts: safeContacts, hasAd: Boolean(jobAdFile) }
})

fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'applications.json'), JSON.stringify(outApps, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'ads.json'), JSON.stringify(ads, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'study.json'), JSON.stringify(JSON.parse(redactText(JSON.stringify(study))), null, 2) + '\n')

// ---- self-check ----
const all = ['applications.json', 'ads.json', 'study.json'].map((f) => fs.readFileSync(path.join(outDir, f), 'utf8')).join('\n')
const bad = []
if (nameRe) for (const m of all.matchAll(new RegExp(nameRe.source, 'giu'))) bad.push(m[0])
for (const re of phoneRes) for (const m of all.replace(/\[phone removed\]/g, '').matchAll(new RegExp(re.source, 'g'))) bad.push(m[0])
if (bad.length) { console.error('REDACTION FAILED, leftovers:', bad.length); process.exit(1) }
console.log(`redacted ${outApps.length} applications, ${Object.keys(ads).length} ads; ${tokens.size} name tokens scrubbed`)
