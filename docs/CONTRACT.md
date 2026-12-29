# INSIDER KEY · contract between server, team web and patient app

Zero dependencies: Node 26 (`node:http`, `node:sqlite`, `node:crypto`), plain ES modules in the browser, no build, no CDN. English is the default language, Spanish the second. Always write "Longevity Journey" in full. No emojis. Never invent clinical data: what is missing is shown as pending.

## Files and owners
- server/, scripts/seed-demo.mjs, tests/ -> server agent
- public/index.html (login), public/login.js, public/app.html, public/js/patient/*.js, public/css/patient.css -> patient agent
- public/team.html, public/js/team/*.js, public/css/team.css -> team agent
- public/css/base.css, public/js/core.js, docs/CONTRACT.md -> shared; do not edit, report needs instead.
- scripts/import-private.mjs reads private/patients.json (real data, git-ignored). Real names never appear in code, tests, demo seed or docs.

## Roles
physician, clinical_assistant, insider_guide, practitioner, nutritionist, front_desk, marketing, admin_finance, management, patient.

Owner decision that overrides the documents: **insider_guide sees absolutely everything physician and clinical_assistant see**, including Studio. Publishing clinical content to the patient still needs a physician.

### Menu by role (GET /api/me returns `menu`)
| section | physician | clinical_assistant | insider_guide | practitioner | nutritionist | front_desk | marketing | admin_finance | management |
|---|---|---|---|---|---|---|---|---|---|
| today, patients | y | y | y | y | y | - | - | today only | y |
| board | y | - | y | - | - | - | - | - | y |
| lab | y | y | y | - | - | - | - | - | y |
| studio | y | - | y | - | - | - | - | - | y |
| schedule, alerts | y | y | y | y | y | - | - | - | y |
| peptides | y | y | y | - | - | - | - | y | y |
| rewards | - | - | y | - | - | - | y | y | y |
| reports | - | - | y | - | - | - | y (figures only, no names) | y | y |
| settings | - | - | y (read only) | - | - | - | - | y | y |
front_desk gets an empty menu and a plain "charges are handled in Odoo" page.

### Record permissions (enforced in the server; UI only mirrors `me.can`)
kind: R read, W create/edit draft, P publish
| kind | physician | clinical_assistant | insider_guide | practitioner | nutritionist | admin_finance | management |
|---|---|---|---|---|---|---|---|
| diagnosis, finding, goal | RWP | RW | R | - | R | - | R |
| study, indicator | RWP | RW | R | - | R | - | R |
| history (functional medical history) | RWP | RW | R | - | R | - | R |
| plan, treatment, supplement | RWP | R | R | R | R | - | R |
| nutrition | RWP | R | R | - | RWP | - | R |
| appointment | R | R | RWP | R | R | - | R |
| session | RWP | R | RWP | RWP | - | - | R |
| peptide | RWP | RW | RWP | - | - | R | R |
| payment | R | R | RWP | - | - | RWP | R |
| message | RWP | RWP | RWP | - | - | - | R |
| checkin, note (internal, never to patient) | RW | RW | RW | - | RW | - | R |
| reward | - | - | RWP | - | - | RWP | R |
| patient profile | R | RW | RW | R | R | RW | R |
practitioner and nutritionist only reach patients assigned to them (`assigned` list of user ids on the patient). front_desk and marketing reach no patient record.
A patient reads only their own records with status `published`, never kinds note, checkin, history, nor internal fields.

## Records
One table `records(id, patient_id, kind, status draft|published|archived, data JSON, version, created_by, created_at, updated_by, updated_at, published_by, published_at)`. Nothing is deleted: archive. Every change keeps the previous version in `record_versions`. PATCH sends `version`; mismatch -> 409. Text fields may be a string or `{en, es}`. Dates YYYY-MM-DD, times HH:MM, money integer cents MXN.

data by kind (all fields optional except those marked *):
- diagnosis: key* "D1", type* basic|origin|origin_gastro|super_human, date, conclusion, note
- finding: title*, text, diagnosis, indicators[], attends (what part of the plan answers it), color improve|important|priority
- goal: text*, target, remeasure
- study: name*, type* inbody|gut|epigenetic|epigenetic_report|biological_age|labs|skin|history|plan|sleep|other, date, state requested|waiting|received|reviewed, link (https original, team only), file_id, file_name, source_label, review_flag (string, team only)
- indicator: name*, value, unit, system hormonal|thyroid|metabolic|inflammation|nutrients|liver|lipids|blood|body|skin|age|other, study labs|epigenetic|gut|body|skin|age, lab_range, optimal, optimal_min, optimal_max, status optimal|improve|important|priority|null, date, explain, plan_link, series[{key,date,value}]
- plan: key* "Plan 1", name, start, end, state proposed|active|paused|closing|finished|cancelled, months, objectives[], phases[{name,start,end,focus}], ends_label (free text from the clinic's sheet), source_link, amount_cents, progress_reported
- treatment: name*, area* aesthetic|regenerative|dermocosmetic|biohacking|other, plan, sessions, done, unit_cents (hidden from practitioner), before, after, with, notes, month
- supplement: name*, type supplement|skincare|habit, dose, time morning|noon|evening|night, days[], why, start, end
- peptide: name*, presentation syringe|vial, scheme, start, end, indicated, applied, delivered, next_delivery, how_to
- nutrition: goal, meals[{time,name,text}], avoid[], avoid_until, prefer[], hydration, notes, next_visit
- appointment: treatment*, date*, time, minutes, with, prep, state to_confirm|confirmed|change_requested|done|cancelled, change_note
- session: treatment_id, treatment, date, by, notes  (creating a published one adds 1 to treatment.done)
- payment: n, amount_cents, due, paid_on, state paid|due|overdue|scheduled, method
- message: from patient|team, text*, medical bool   ·   checkin: week, text, mood   ·   note: text*
- reward: level Balance|Revitalize|Prosperity|Vitality, milestone, benefit, delivered, coupon, expires
- history: sections[{title,text}]
Patient-made: `log` {date, item, done} (routine marks), `reaction` {text, peptide}.

patient: {id, name, preferred, state, state_note, doctor, guide, email, phone, birth, tags[], assigned[], review_flags[], created_at}. States: candidate, in_diagnosis, in_studies, plan_in_progress, plan_presented, deciding, active, closing, renewing, member. Extra flag `paused` with reason (team only). `review_flags`, `state_note` never reach the patient.

## API (JSON; every write needs header `X-IK: 1` and same Origin)
Errors: `{error: code, message: {en, es}}`; 400, 401, 403, 404, 409, 413, 429.
- POST /api/login {user, password} -> {role, must_change}. Cookie `ik` HttpOnly SameSite=Strict (Secure when behind https). 8 failures per user or 30 per IP in 15 minutes -> 429. Same message for unknown user and wrong password, similar timing.
- POST /api/logout · POST /api/password {current, next} (min 10 chars; clears must_change; ends other sessions). While must_change is true every other route except /me and /logout answers 403 `must_change`.
- GET /api/me -> {id, user, name, role, must_change, menu[], can:{kind:"RWP"}, patient_id, lang}; PATCH /api/me {lang}
- Patient only: GET /api/my -> {patient, records:{kind:[...]}, visible_sections[], today}. Sections depend on state: candidate -> no access; diagnosis states -> today, visits, me; plan_presented/deciding -> + plan, health; active and later -> all; member -> 403 `membership_ended`.
  POST /api/my/log {date,item,done} · POST /api/my/reaction {text,peptide} · POST /api/my/message {text,medical} · POST /api/my/appointments/:id {action: confirm|request_change, note}
- Team: GET /api/patients?q=&state= -> {patients:[{id,name,state,paused,doctor,guide,plan:{key,start,end,state,ends_label}, progress 0..1|null, next:{treatment,date,time,state}|null, alerts n, studies n, flags n, has_access, last_login}]}
  GET /api/patients/:id -> {patient, records:{kind:[...]}, access:{user,active,must_change,last_login}|null, can}
  POST /api/patients · PATCH /api/patients/:id
  POST /api/patients/:id/records {kind,data,status} · PATCH /api/records/:id {data,version} · POST /api/records/:id/publish · POST /api/records/:id/archive · GET /api/records/:id/versions
  GET /api/patients/:id/view-as -> exactly what GET /api/my would give (physician, insider_guide, management)
  POST /api/patients/:id/access {action: create|reset|disable} -> {user, temporary_password?} once (insider_guide, clinical_assistant, management)
  POST /api/patients/:id/files?name=&type= (raw body, PDF/PNG/JPEG/DOCX/PPTX checked by signature, 25 MB) -> {file_id}; stored outside public with random name; GET /api/files/:id streams with permission check, `nosniff`, attachment except PDF/images. Patient only downloads files of a published study.
- GET /api/today -> role-aware {counts:{}, alerts[], appointments[], tasks[]} · GET /api/board · GET /api/schedule?from=&to= · GET /api/lab -> {studies[], flagged[]} · GET /api/peptides · GET /api/rewards · GET /api/reports (figures without names for marketing) · GET /api/studio -> patients whose plan is to be built, with days left
- GET /api/alerts -> computed, not stored: {id,type,urgency high|mid|low,patient_id,patient,text{en,es},due}; the 14 types of the documents that the data allows (confirm visit 7d/48h/24h, plan overdue 3 business days, plan ending 7d, delayed plan 5d, phase start, milestone, peptide delivery 14d/7d, late study, payment due 7d, session not registered, check-in pending, patient declined). POST /api/alerts/:id/done
- Settings: GET /api/users · POST /api/users {user,name,role} -> temporary_password once · PATCH /api/users/:id {role,active} (management, admin_finance; cannot change own role; only management may grant management) · GET /api/audit (management)
- GET /healthz

Audit: login, failed login, view of a patient file, every write, publish, file download, access changes.

## Look
Reference: dark steel-blue gradient, glass cards with fine light edge, thin large numbers, small lowercase labels, pill navigation floating at the bottom with a dark active pill, white active chip, thin progress bars, tiny trend lines with a dot. Status always has a written name besides the color. 44px targets, 4.5:1 contrast, keyboard, reduced motion.
Motion to keep from the previous version: arc that draws once with counting number, pieces rising in cascade, sliding active pill with spring, wave() on confirm / mark / send, calendar tile that slides with spring and tints its card, brief snow Dec 24-26 and gold sparks Dec 31-Jan 1 on the Visits calendar. Nothing loops forever.
