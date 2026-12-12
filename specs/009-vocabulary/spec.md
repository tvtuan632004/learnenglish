# Spec: 009 Vocabulary Module (flexible learning)

Source: the Product Owner's task "IMPLEMENT VOCABULARY MODULE" (2026-12-12), together with Master Spec §7. Where the two differ, the newer Product Owner task decides. This applies to the 7-day cycle: it **prioritises** reviewing the week's words, but it **does not lock** new words, topics or the module. Goals are optional, and there is no fixed quota.

## Scope

- **Import:** all of `content/sources/vocab.txt` (FLYER "5000 từ vựng IELTS" page text, kept byte-for-byte). It is imported as `needs_review` with stable IDs and source line references. Adverts, page text and table headers are ignored.
- **Overview:** Recommended for You (with reasons and refresh), Browse by Topic (cards from the database), My Vocabulary and Review. The page never lists the whole catalog.
- **Topic detail:** search (accent-insensitive), status filter, part-of-speech and difficulty filters (only when that data exists), sort, pagination, multi-select to study, bookmarks and in-topic recommendations.
- **Word detail:** word, IPA, browser speech (when an English voice exists), meanings, IPA variants, other meanings of the same word, related words that share a head word, topics with source lines, progress and answer history. Enrichment fields (part of speech, usage, forms, family, collocations, examples, grammar links) are shown only when present.
- **Sessions:** recommended, topic, custom, review, mixed, new, daily and weekly. Before starting, the learner can change size, topics, new/review ratio, mode and exercise types, and can skip or replace any word.
- **Exercises:** flashcard (self-rated), EN→VI and VI→EN multiple choice, typing, IPA recognition, matching, and listening (browser speech, practice only). Fill-in-the-blank needs verified examples, which the source lacks, so it is shown as unavailable.
- **Practice vs Assessment:** practice gives immediate feedback and allows retries, but only the first try counts. Assessment hides answers until submit, then grades, saves history, records mistakes and offers a retry of the wrong words.
- **Progress per word and account:** New, Learning, Reviewing and Mastered; attempts, correct and incorrect counts, last studied, last reviewed, next review, review and mistake history, and bookmarks. Progress survives reloads.
- **7-day weeks:** an optional goal and preferred topics that carry over to the next week, daily and weekly assessments, a 7-day activity row, past weeks and week detail. Nothing is reset when a new week starts.

## Rules (configurable defaults pending Product Owner approval)

- **Review intervals** after each spaced correct answer: 1, 3, 7, 14, 30 and 60 days (`EW_VOCAB_REVIEW_INTERVALS`).
- **Spaced answers only:** a correct answer raises the stage only when the word is due. A wrong answer resets it to stage 0, due immediately.
- **Statuses:** stage ≥ 4 (`EW_VOCAB_MASTERY_STAGE`) is Mastered and stage 2–3 is Reviewing. The earliest Mastered is the 4th spaced correct answer, about 11 days after first study. One correct answer or simply seeing a word never makes it Mastered.
- **"Lâu chưa ôn":** studied at least 21 days ago and not yet due.
- **Recommendation scoring (rule-based):** due date and how overdue, last answer wrong, repeated mistakes, still learning, this week's words not yet reviewed today, open sessions, preferred topics and bookmarks. Grammar relevance counts only when an entry has grammar links. Difficulty, CEFR and frequency are not assumed.

## Duplicates

- **One entry is one word with one meaning.** The same word and meaning repeated across topics, even with a differently written IPA, is one entry with several topic memberships: 239 source rows were merged. Extra IPA spellings are kept as `ipa_variants`.
- **Different meanings stay separate entries.** This covers 148 words, such as *Performance* (4 meanings). They are linked on the word page as "Nghĩa khác của cùng từ" and are not merged mechanically.

## Not in this version

- **Grammar links:** no grammar ↔ vocabulary links (the source has none, and no links are invented). The Grammar page has no vocabulary links yet.
- **Content:** no AI, no generated examples, no CEFR, part of speech or difficulty data.
- **Access:** the catalog is Admin-only while it is `needs_review`, like the knowledge library. Learners see a pending-review notice.
