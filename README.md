# Job application tracker

Live: https://hunab-ku-co.github.io/job-tracker/

React 18 + Vite 5, built into `docs/` and served by GitHub Pages (branch `main`, folder `/docs`).

## Run locally
- `npm install`
- `npm run dev` for the dev server, `npm run build` to rebuild `docs/`, `npm run preview` to check the build.
- Base path is `/job-tracker/`.

## Adding or editing applications
All content is data driven and lives in `src/data/`:
- `applications.json`: one object per application (company, role, status, appliedDate, applicationDeadline, location, process stages, currentStage, events, contacts, notes, url, `highlightContact`).
- `ads.json`: full job ad text keyed by application `id`. Shown in a collapsed card on each application.
- `study.json`: `learningObjectives` (topics with subtopics and status) and `examObjectives` (certifications).

## Privacy
This site is public. It contains no personal information: no personal names, phone numbers or street addresses, including inside ad texts. Contacts are shown by role and company, with an email only when it is a public/company address.

`src/data/*.json` is generated from private raw input by a repeatable script, so the raw files are never committed:

    node scripts/redact.mjs --in <raw-data-dir> [--names-file <file>]

The script scrubs names (collected from the raw contacts plus an optional private names file), replaces them with `[name removed]`, and replaces phone numbers with `[phone removed]`. It fails if anything is left behind.
