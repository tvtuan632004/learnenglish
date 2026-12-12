# P0 roadmap and feature backlog

Source: `docs/MASTER_SPEC.md` V0.5 and constitution v1.0.0. Analysis date: 2026-12-11. This file holds the P0 module dependencies, the planned feature order and the open Product Owner decisions. Each feature's design lives only in its own `specs/NNN-*/` folder.

## How the Master Spec phases map to Spec Kit

The Master Spec phases P01 (BA/SRS) and P03 (ERD, API, content schema) are produced inside each feature's `spec.md`, `plan.md`, `data-model.md` and `contracts/`, rather than as separate documents such as `requirements.md` or `database.md`. This keeps one source of truth for each subject. P02 (UI baseline) is its own feature. P07 (real data and QC) and P08 (UAT) are release gates, not features.

## P0 module dependencies

```mermaid
flowchart TD
  F[001 Foundation ✓] --> AU[002 Account & Auth]
  F --> ST[003 Storage, Backup & Restore]
  F --> UI[004 UI baseline Editorial V4]
  KB[/Source materials audit<br/>+ content schema/] --> CS[005 Content schema & CMS import]
  AU --> CS
  ST --> CS
  CS --> EX[006 Shared Assessment Engine]
  AU --> EX
  CS --> GR[007 Grammar + progression]
  EX --> GR
  CS --> TP[008 Tips & Tricks]
  EX --> TP
  CS --> VO[009 Vocabulary library + Weekly Cycle]
  EX --> VO
  GR --> GV[Grammar × Vocabulary examples]
  VO --> GV
  CS --> SE[010 Search FTS5 EN/VI]
  GR --> ML[011 My Learning & Analytics]
  VO --> ML
  TP --> ML
  UI -.styles every screen.-> GR
```

Key observations:

- **Account & Auth** blocks every per-user record: progress, attempts, vocabulary weeks, notes and analytics. It also protects the admin and CMS endpoints.
- **The content schema** blocks every knowledge module, assessment questions and search. Under constitution VII it can be fixed only after the source materials are audited. This is the main dependency on the Knowledge Base.
- **The assessment engine** is shared by Grammar, Vocabulary and Tips, so it comes before them. Thresholds are configuration data, not code, so the engine itself does not need threshold values.
- **My Learning** sits last because it only reads events and results produced by the other modules.

## Feature backlog

### A. Can start now (no Knowledge Base needed)

| # | Feature | Scope | Acceptance criteria | Blocked by |
| --- | --- | --- | --- | --- |
| 002 | Account & Authentication | Admin and Learner roles; login and logout; hashed passwords; expiring, revocable sessions; login throttling; CSRF protection; per-user data scoping; profile and password change; first admin created by a local command. No public registration. | AC-01, AC-12, AC-14 | Decision D1 |
| 003 | Storage, Backup & Restore | Configurable SSD and HDD roots; consistent SQLite backups (online backup API) with checksums; a tested restore; a clear warning when the HDD is missing; no empty database created at a wrong path on start-up. | AC-13 | Decision D2 (only the real paths and schedule; the mechanism can be built with configurable defaults) |
| 004 | UI baseline (Editorial V4) | Screen inventory; navigation flows; loading, empty, error, locked and success states; responsive layout; accessibility; design tokens. Move the one-line CSS to Tailwind and tokens, and split `App.tsx` into per-screen components. Ends with Product Owner review. | AC-15, AC-20 (needs approval) | Product Owner review at the end; can run alongside 002 and 003 |

### B. Needs the Knowledge Base (source materials and content schema)

| # | Feature | Depends on | Acceptance criteria | Open decisions |
| --- | --- | --- | --- | --- |
| 005 | Content schema & CMS import (staging, validation, preview diff, publish, versions, rollback, export) | Materials audit, 002, 003 | AC-05, AC-08, AC-19 | D3, D4 |
| 006 | Shared Exercise & Assessment Engine (question types, Practice and Assessment modes, rule-based grading, attempt history, mistakes) | 005, 002 | AC-17 | D5 |
| 007 | Grammar library, lessons and progression (prerequisites enforced by the backend, configurable completion rules) | 005, 006 | AC-02, AC-03, AC-04 | D5 |
| 008 | Tips & Tricks | 005, 006 | AC-02 to AC-04 for Tips | D5 |
| 009 | Vocabulary library and Weekly Learning Cycle, then Grammar × Vocabulary example selection | 005, 006, 007 | AC-06, AC-07, AC-16 | D6 |
| 010 | Search (FTS5, English and Vietnamese, respects permissions and prerequisites) | 005, 007 | AC-11 | none |
| 011 | My Learning & Analytics (history, Mistake Notebook, notes and bookmarks, weekly and monthly reports) | 007–009 | AC-18 | D7 |

After these come P07 (real data import, content QC and end-to-end regression) and P08 (UAT, local deployment and handover).

### Out of scope until approved

IELTS (P1, Master Spec §9), and Docker or LAN/Internet deployment.

### Recommended order

Start with 002 as soon as D1 is answered, then 003. Run 004 alongside them. Meanwhile the Product Owner supplies the source materials for the audit that unlocks 005.

## Product Owner decisions

Decisions are listed in the order the features need them. Proposed defaults are only suggestions and must be approved before use.

**Approval update (2026-12-11):** The Product Owner approved D1: local CLI first Admin and password reset, seven-day revocable sessions, Admin/Learner roles, no public registration and localhost binding. D2 is also approved: configurable SSD/HDD paths, daily automatic backup with catch-up, 14 automatic copies, manual copies excluded from retention, and verified pre-migration/pre-restore safety. Features proceed in order 002 → 003 → 004; stop after 004 for UI review.

**Implementation checkpoint (2026-12-11):** Features 002–004 are verified; final Editorial V4 UI acceptance by the Product Owner is pending. The Product Owner approved the four lessons in `content/foundation-sample.md` as development demo data, and the bounded 005 demo slice (`specs/005-demo-content-flow/`) is verified: import → SQLite → API → Grammar UI. D3/D4 remain open for the official content schema, package format and full CMS. Knowledge package v0.2 is imported into the dev DB as `needs_review` (Admin-only review); its taxonomy order is a proposal awaiting Product Owner review.

**Vocabulary checkpoint (2026-12-12):** 009 is implemented on the imported `vocab.txt` catalog (`needs_review`, Admin-only), ahead of a general 006 engine; its practice and assessment logic is vocabulary-specific. The Product Owner's 2026-12-12 task partly settles D6: there is no fixed curriculum or quota, goals are optional, nothing is locked by week or topic, the cycle only prioritises reviewing the week's words, and nothing resets at a week boundary. The weeks start on the learner's first study or goal date. Still open: approval of the review intervals, the Mastered rule and a pass threshold for weekly assessments (none is applied).

| ID | Decision (Master Spec §17) | Needed by | Proposed default |
| --- | --- | --- | --- |
| D1 | Auth: how the first admin is created, session lifetime, local password reset, network exposure | 002 | Admin created by a local CLI command; 7-day session cookie that can be revoked; password reset only by a local CLI command; access from `127.0.0.1` only |
| D2 | Real SSD and HDD paths, backup frequency and retention, media lifecycle | 003 | Daily backup plus a manual backup button; keep the last 14 copies; paths set in `backend/.env` |
| D3 | Source materials: inventory, usage rights, completeness, taxonomy and learning order | 005 | None. The materials must be supplied first. |
| D4 | Import package format and versioning or migration policy | 005 | JSON/ZIP package as described in Master Spec §14 |
| D5 | Completion rules and pass thresholds per lesson type; retry the whole test or only wrong answers; accepted equivalent answers | 006–008 | None. Thresholds are stored as configuration. |
| D6 | Weekly cycle: start day, missed or overdue days, words per session, policy when a week is not passed | 009 | None |
| D7 | Analytics: definition of study session and idle time, accuracy scope, threshold for weak knowledge | 011 | None |
| D8 | UI: final Editorial V4 baseline approval and the official fonts | 004 | Review after 004 |
| D9 | QC: test matrix, performance targets, UAT criteria; whether to use Playwright instead of the current Edge headless smoke | 004+ | Playwright when user flows first need interaction (002) |
