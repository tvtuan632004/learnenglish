# Knowledge audit — Batch 00

**Date:** 2026-12-11 · **Status:** DRAFT · **Publication:** none

This is the inventory and coverage record for Knowledge Engineering. Product scope and
business rules remain in `docs/MASTER_SPEC.md`; this file records evidence and content gaps.
No site was crawled, no source page was copied into the repository, and no source-derived
lesson or question bank has been published. The Product Owner's V0.6 Draft and original
learning materials were not present in the workspace at this check. The taxonomy and
curriculum below are candidates taken from the current Knowledge Engineering instruction,
not a claim that CEFR officially assigns each grammar topic to one level.

## Source inventory and reuse boundary

| Source | Access checked | Useful for | Reuse decision |
| --- | --- | --- | --- |
| [British Council LearnEnglish grammar](https://learnenglish.britishcouncil.org/free-resources/grammar) | Public A1–A2 index and lessons visible | Beginner topic inventory and rule cross-check | Reference and links only. [British Council terms](https://www.britishcouncil.org/terms) restrict republication and modification. |
| [Cambridge Grammar Today](https://dictionary.cambridge.org/grammar/british-grammar/) | Public grammar pages visible via search | Terminology, forms, exceptions | Reference and links only. [Cambridge copyright notice](https://www.cambridge.org/gb/legal/copyright) restricts copying/adaptation without permission. |
| [Cambridge Dictionary](https://dictionary.cambridge.org/) | Selected entry and pronunciation pages visible | Sense and IPA verification | Reference and links only; no dictionary-entry import. |
| [Council of Europe CEFR](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) | Descriptor pages visible | Proficiency descriptors, not a fixed grammar syllabus | Cite level framework. [Copyright guidance](https://www.coe.int/en/web/portal/copyright-licensing-permissions) permits citation; reuse of publication material has conditions. |
| [Oxford Learner's Dictionaries](https://www.oxfordlearnersdictionaries.com/) | [robots.txt](https://www.oxfordlearnersdictionaries.com/robots.txt) visible | Potential dictionary cross-check | No automated collection: its robots file disallows `ChatGPT-User` and other AI agents. No content imported. |
| [Test-English](https://test-english.com/) | Public level index visible | Secondary coverage comparison | Reference only. Its [terms](https://test-english.com/terms-of-use/) say test questions and materials are copyrighted. |
| [Perfect English Grammar](https://www.perfect-english-grammar.com/) | Home/category links visible | Secondary grammar coverage comparison | Reference only; reuse permission not established. |
| [Purdue OWL](https://owl.purdue.edu/) | Home/resource index visible | Later writing and academic usage reference | Reference only; its footer restricts republication without permission. |
| Product Owner Scribd link | Inaccessible through available browsing tool | Unknown | Await a lawfully supplied copy and rights information. |
| Product Owner Facebook link | Only a temporary-block page returned | Unknown | Await a lawfully supplied copy and rights information. |

The browsing tool could not retrieve British Council, Cambridge or Council of Europe
`robots.txt`; no crawler was run against them. Oxford's robots file advertises a sitemap,
but it was not fetched. Before any automated collection, recheck robots, terms, licence,
sitemap and permitted rate for the exact source and agent. A free-to-read page is not a
licence to reproduce its lesson, examples or exercises.

## Candidate taxonomy and curriculum

The instruction proposes G01–G20 as content categories: G01 Parts of Speech; G02 Sentence
Foundations; G03 Nouns & Noun Phrases; G04 Pronouns & Determiners; G05 Verb Foundations;
G06 Time, Tense & Aspect; G07 Questions & Negation; G08 Adjectives & Adverbs;
G09 Prepositions; G10 Modal Verbs; G11 Verb Patterns; G12 Passive & Causative;
G13 Conditionals & Wishes; G14 Reported Speech; G15 Clauses & Sentence Combining;
G16 Linking & Discourse; G17 Advanced Structures; G18 Word Formation;
G19 Usage & Register; G20 Consolidation & Mixed Practice.

Category, teaching order, estimated CEFR level and prerequisite are separate properties.
For Vocabulary, the provisional order is essential daily words → common verbs and nouns →
everyday communication → work/study and topic words → collocations/phrasal verbs →
academic and advanced contextual senses. A lemma may have multiple senses and levels;
word family and example links must not duplicate the lemma as separate unrelated entries.
For Tips, the provisional groups are Grammar Tips, Confusing Words, Vocabulary Learning,
Sentence Patterns, Common Mistakes, and Usage & Register. These are navigation groups,
not a requirement to fill every group with placeholder content.

The initial Pre-A1 → A1 sample path is:

```text
G01-POS (recognise word roles)
  → G02-SENTENCE (subject, verb, object and complement)
  → G05-BE (present forms of be)
  → G06-PRESENT-SIMPLE (ordinary verbs and do-support)
```

This graph is acyclic and is a teaching proposal. It does not imply that learners must
finish every G01 topic before searching G06. The British Council places both *present
simple* and *present simple: to be* in its A1–A2 section; their placement in this sample
path is a pedagogical choice for learners starting from zero, not an official CEFR
classification. [A1–A2 index](https://learnenglish.britishcouncil.org/free-resources/grammar/a1-a2),
[CEFR descriptors](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors).

## Coverage matrix — representative sample only

| Knowledge ID | Category | Level hint | Prerequisite | Reference check | Theory | Formula | Examples | Questions | Machine validation | Human review | Publication |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G01-POS | G01 | Pre-A1 | none | Cambridge sentence terminology | draft | n/a | draft | draft | IDs/links pass | pending | no |
| G02-SENTENCE | G02 | Pre-A1 | G01-POS | Cambridge sentences/subjects | draft | draft | draft | draft | IDs/links pass | pending | no |
| G05-BE | G05 | Pre-A1 → A1 | G02-SENTENCE | British Council + Cambridge be | draft | draft | draft | draft | IDs/links pass | pending | no |
| G06-PRESENT-SIMPLE | G06 | A1 | G05-BE | British Council + Cambridge present simple | draft | draft | draft | draft | IDs/links pass | pending | no |

The companion `foundation-sample.md` contains original Vietnamese explanations and
English examples for these four IDs. It is a manuscript for testing content depth and
relations, not an approved CMS package or an implemented database.
The other G01–G20 categories have not been audited for lesson-level completeness.

On 2026-12-11, a read-only Python structure check passed: four lesson IDs, nine example
IDs, four vocabulary-sense IDs, eight question IDs and one tip ID; all references resolve,
definitions are unique, prerequisite links are acyclic and table cells are nonempty.
This is structural evidence only. An author self-review corrected the definition of
object and added a Present Simple exception note; independent linguistic review remains
pending.

## Gaps and decisions before a publishable package

**Demo-slice review (2026-12-11):** Product Owner approved the four lessons in
`foundation-sample.md` for development demo use only. The present-simple and *be* rules
were checked against the linked British Council explanations; EX-02's Vietnamese analysis
was corrected to call *ready* a subject complement. The material still needs independent
linguistic review before any official publication. The bounded demo importer may use this
manuscript without deciding D3/D4 for the full knowledge base.

1. Obtain the V0.6 Draft and Product Owner source materials. Compare them with V0.5 and
   this candidate taxonomy; record differences before fixing the curriculum or schema.
2. Confirm source rights and accents for any externally supplied vocabulary/media.
3. Have a qualified reviewer check linguistic accuracy, naturalness and Vietnamese
   explanations. Machine checks alone cannot set `APPROVED`.
4. Confirm D3 (source inventory and final taxonomy) and D4 (content schema/package
   format). Do not create physical knowledge tables or a CMS import migration yet.
5. Later batches need coverage beyond the four sample IDs. Neither topic count nor word
   count is a completeness measure.
