import React, { useEffect, useMemo, useState } from 'react'
import applications from './data/applications.json'
import ads from './data/ads.json'
import study from './data/study.json'
import {
  fmtDate, fmtShort, daysUntil, deadlineOf, sortApplications, statusClass,
  nextStep, currentStageLabel, upcomingCalls, parseWindow, parseAd,
} from './util.js'

const STATUS_CYCLE = ['todo', 'learning', 'done']
const STATUS_LABEL = { todo: 'To do', learning: 'Learning', done: 'Done' }
const LS_KEY = 'job-tracker:study-status:v1'

function appliedLabel(a) {
  if (a.appliedDate) return fmtDate(a.appliedDate)
  return /prepar/i.test(a.status) ? 'not sent yet' : 'date unknown'
}

function Badge({ status }) {
  return <span className={`pill status ${statusClass(status)}`}>{status}</span>
}

function DeadlineChip({ date }) {
  if (!date) return <span className="muted">No deadline</span>
  const n = daysUntil(date)
  const rel = n < 0 ? `${-n} d ago` : n === 0 ? 'today' : `in ${n} d`
  return (
    <span className={`deadline ${n >= 0 && n <= 14 ? 'soon' : ''}`}>
      {fmtDate(date)} <em>({rel})</em>
    </span>
  )
}

function Ad({ id }) {
  const text = ads[id]
  const blocks = useMemo(() => parseAd(text), [text])
  if (!text) return null
  return (
    <details className="ad-fold">
      <summary>
        <span>Full job ad (saved word for word)</span>
        <span className="hint-inline">tap to open</span>
      </summary>
      <div className="ad-body">
        {blocks.map((b, i) =>
          b.t === 'h' ? <h4 key={i}>{b.text}</h4>
          : b.t === 'ul' ? <ul key={i}>{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul>
          : <p key={i}>{b.text}</p>,
        )}
      </div>
    </details>
  )
}

function Contacts({ a }) {
  const cs = a.contacts || []
  if (!cs.length) return null
  return (
    <div className={`contacts ${a.highlightContact ? 'highlight' : ''}`}>
      <h4>{a.highlightContact ? 'Key contact' : 'Contacts'}</h4>
      <ul>
        {cs.map((c, i) => (
          <li key={i}>
            <strong>{c.role}, {c.company}</strong>
            {c.email ? <> · <a href={`mailto:${c.email}`}>{c.email}</a></> : null}
            {(c.callWindows || []).length ? (
              <div className="call-windows">
                {c.callWindows.map((w) => {
                  const p = parseWindow(w)
                  const past = daysUntil(p.date) < 0
                  return <span key={w} className={`pill call ${past ? 'past' : ''}`}>Call {p.label}</span>
                })}
              </div>
            ) : null}
            {c.other ? <div className="muted">{c.other}</div> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Stages({ a }) {
  const process = a.process || []
  if (!process.length) return null
  const idx = a.currentStage ? process.indexOf(a.currentStage) : -1
  return (
    <div className="stages">
      <h4>Process</h4>
      <ol>
        {process.map((s, i) => (
          <li key={s} className={i < idx ? 'done' : i === idx ? 'current' : ''}>
            <span className="dot-s" />{s}
          </li>
        ))}
      </ol>
    </div>
  )
}

function Events({ a }) {
  const ev = a.events || []
  if (!ev.length) return null
  return (
    <div className="events">
      <h4>Events</h4>
      <ul>
        {ev.map((e, i) => (
          <li key={i}>
            <strong>{fmtDate(e.date)}</strong> · {e.stage || e.type}
            {e.outcome ? <span className="pill outcome">{e.outcome}</span> : null}
            {e.note ? <div className="muted">{e.note}</div> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

function AppCard({ a }) {
  const d = deadlineOf(a)
  return (
    <article className={`app-card ${a.highlightContact ? 'has-highlight' : ''}`} id={a.id}>
      <header>
        <div>
          <p className="company">{a.company}</p>
          <h3>{a.role}</h3>
        </div>
        <Badge status={a.status} />
      </header>
      <dl className="facts">
        <div><dt>Applied</dt><dd>{appliedLabel(a)}</dd></div>
        <div><dt>Deadline</dt><dd><DeadlineChip date={d} /></dd></div>
        <div><dt>Location</dt><dd>{a.location}{a.workplace ? ` · ${a.workplace}` : ''}</dd></div>
        {a.department || a.team ? <div><dt>Team</dt><dd>{a.department || a.team}</dd></div> : null}
        {a.reportsTo ? <div><dt>Reports to</dt><dd>{a.reportsTo}</dd></div> : null}
        <div><dt>Stage</dt><dd>{currentStageLabel(a)}</dd></div>
        <div className="wide"><dt>Next step</dt><dd>{nextStep(a)}</dd></div>
      </dl>
      {a.highlightContact ? <Contacts a={a} /> : null}
      <div className="two-col">
        <Stages a={a} />
        <Events a={a} />
      </div>
      {!a.highlightContact ? <Contacts a={a} /> : null}
      {a.applicationRequires?.length ? (
        <p className="muted"><strong>Application needs:</strong> {a.applicationRequires.join(', ')}</p>
      ) : null}
      {a.notes ? <p className="notes"><strong>Notes.</strong> {a.notes}</p> : null}
      {a.url ? (
        <p className="link-row"><a href={a.url} target="_blank" rel="noreferrer">Original posting{a.source ? ` (${a.source})` : ''} ↗</a></p>
      ) : null}
      <Ad id={a.id} />
    </article>
  )
}

function Overview({ list }) {
  return (
    <section className="paper-section">
      <h2>Overview</h2>
      <p className="hint">Upcoming deadlines first. Tap a row to jump to its card.</p>
      <div className="overview" role="table">
        <div className="ov-row ov-head" role="row">
          <span>Company / role</span><span>Status</span><span>Applied</span><span>Deadline</span><span>Location</span><span>Stage / next step</span>
        </div>
        {list.map((a) => (
          <a key={a.id} className="ov-row" href={`#${a.id}`} role="row">
            <span className="ov-main" data-label="Role"><strong>{a.company}</strong><br />{a.role}</span>
            <span data-label="Status"><Badge status={a.status} /></span>
            <span data-label="Applied">{appliedLabel(a)}</span>
            <span data-label="Deadline"><DeadlineChip date={deadlineOf(a)} /></span>
            <span data-label="Location">{a.location}</span>
            <span data-label="Next"><em>{currentStageLabel(a)}</em><br />{nextStep(a)}</span>
          </a>
        ))}
      </div>
    </section>
  )
}

function useStudyStatus() {
  const [over, setOver] = useState(() => {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') } catch { return {} }
  })
  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(over)) } catch { /* ignore */ }
  }, [over])
  return [over, setOver]
}

function Progress({ items, get }) {
  const done = items.filter((x) => get(x) === 'done').length
  const pct = items.length ? Math.round((done / items.length) * 100) : 0
  return (
    <div className="progress" aria-label={`${done} of ${items.length} done`}>
      <div className="bar"><span style={{ width: `${pct}%` }} /></div>
      <small>{done}/{items.length} done</small>
    </div>
  )
}

function Learning() {
  const [over, setOver] = useStudyStatus()
  const topics = study.learningObjectives || []
  const get = (t, s) => over[`${t.topic}::${s.name}`] || s.status
  const flip = (t, s) => {
    const cur = get(t, s)
    const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length]
    setOver({ ...over, [`${t.topic}::${s.name}`]: next })
  }
  return (
    <section className="paper-section" id="learning">
      <h2>Learning objectives</h2>
      <p className="hint">Tap a subtopic to cycle To do → Learning → Done (saved in this browser only).</p>
      {topics.map((t) => (
        <div key={t.topic} className={`topic ${t.priority === 'major' ? 'major' : ''}`}>
          <header>
            <h3>{t.topic}</h3>
            {t.priority === 'major' ? <span className="pill major-pill">Major topic</span> : null}
          </header>
          {t.drivenBy?.length ? <p className="muted">Driven by: {t.drivenBy.join(', ')}</p> : null}
          <Progress items={t.subtopics} get={(s) => get(t, s)} />
          <ul className="subtopics">
            {t.subtopics.map((s) => {
              const st = get(t, s)
              return (
                <li key={s.name}>
                  <button type="button" className={`sub st-${st}`} onClick={() => flip(t, s)}>
                    <span className="sub-name">{s.name}</span>
                    <span className="pill">{STATUS_LABEL[st]}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </section>
  )
}

function Exams() {
  const exams = study.examObjectives || []
  return (
    <section className="paper-section" id="exams">
      <h2>Exam objectives (certifications)</h2>
      {exams.length === 0 ? (
        <div className="placeholder">
          <p className="big">No certifications on the list yet.</p>
          <p className="muted">When a certification exam is chosen (for example a Kubernetes or cloud provider exam), its objectives and domains will be listed here.</p>
        </div>
      ) : (
        exams.map((e) => (
          <div key={e.exam} className="topic">
            <header><h3>{e.exam}</h3>{e.date ? <span className="pill">{fmtDate(e.date)}</span> : null}</header>
            <ul className="subtopics">
              {(e.objectives || []).map((o) => (
                <li key={o.name}><div className="sub"><span className="sub-name">{o.name}{o.weight ? ` · ${o.weight}` : ''}</span><span className="pill">{STATUS_LABEL[o.status] || o.status}</span></div></li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  )
}

export default function App() {
  const list = useMemo(() => sortApplications(applications), [])
  const active = applications.filter((a) => !/reject|withdrawn/i.test(a.status)).length
  const nextDeadline = list.map(deadlineOf).filter((d) => d && daysUntil(d) >= 0).sort()[0]
  return (
    <div className="page">
      <div className="paper">
        <header className="masthead">
          <div className="folio">Job search · 2026–27</div>
          <h1><span className="title-kicker">Application tracker</span>Where things stand</h1>
          <p className="lede">Every application with its stages, contacts and the full ad text kept safe in case the posting disappears.</p>
          <div className="meta-row">
            <span>{applications.length} applications</span><span className="dot" />
            <span>{active} active</span>
            {nextDeadline ? <><span className="dot" /><span>Next deadline {fmtShort(nextDeadline)}</span></> : null}
          </div>
          <nav className="jump">
            <a href="#applications">Applications</a>
            <a href="#learning">Learning</a>
            <a href="#exams">Exams</a>
          </nav>
        </header>
        <Overview list={list} />
        <section className="paper-section" id="applications">
          <h2>Applications</h2>
          <div className="cards">{list.map((a) => <AppCard key={a.id} a={a} />)}</div>
        </section>
        <Learning />
        <Exams />
        <footer className="foot">
          Data lives in <code>src/data/*.json</code>. No personal information is published here: contacts appear by role and company only.
        </footer>
      </div>
    </div>
  )
}
