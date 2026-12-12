# Plan: 009 Vocabulary Module

This feature extends the existing FastAPI app, SQLite database and React app. No new services or dependencies were added.

## Data (migration `0005_vocabulary`)

| Table | Purpose |
| --- | --- |
| `vocab_topics` | 33 topics, ID `vt-<slug>`, source order in `ordinal` |
| `vocab_entries` | One per word and meaning, ID `vw-<sha256(fold(word), fold(meaning))[:16]>`. `status` is `needs_review`. `details` JSON holds later enrichment (`ipa_variants` today) |
| `vocab_memberships` | Entry ↔ topic, with source file and line |
| `vocab_progress` | Per user and entry: stage, counts, last answer, first, last and reviewed times, next review |
| `vocab_sessions` | Generated questions with answers (server side), responses and results, position, score |
| `vocab_attempts` | Append-only answers (`counted` = whether it changed progress); also the review and mistake history |
| `vocab_bookmarks`, `vocab_weeks` | Bookmarks; 7-day weeks (start date, optional goal, preferred topics) |

## Code

- `backend/app/vocab_import.py`: parse, deduplicate and plan the import. A validated `pre-import` backup is taken only when something changes. Upserts never delete, and `details` keys added by later packages are kept.
- `backend/app/vocabulary.py`: text normalisation, accepted typed variants, review schedule, question generation, grading and recommendation scoring. It has no I/O. The clock can be replaced in tests.
- `backend/app/vocab_api.py`: `/api/vocabulary/*`. It covers the overview, topics, words, word detail and bookmarks; recommendations; creating, reading, answering and completing sessions; and the week, week settings and week detail. Reads are Admin-only, and writes are Admin-only and require CSRF.
- `frontend/src/VocabularyPages.tsx`, `VocabularySession.tsx`, `VocabParts.tsx`, `vocab.ts`: the module's routes under `/vocabulary/...`, with styles in `styles.css` (`.vocab-*`).

## Commands

```
cd backend
uv run python -m app.vocab_import --preview      # counts and planned changes, no writes
uv run python -m app.vocab_import                # backs up only if something changes
```
