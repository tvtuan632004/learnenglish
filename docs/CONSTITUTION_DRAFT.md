# Project constitution — draft

Source: the supplied English Workspace project instructions, section 4. This draft has not yet passed the Spec Kit constitution workflow or been checked against the missing Master Specification.

## I. Simplicity

Use KISS, YAGNI and DRY. Prefer a modular monolith. Add abstractions, services and dependencies only for current requirements.

## II. Specification first

Each feature must solve a stated need and have acceptance criteria. Implement only approved scope. Resolve product ambiguities before coding the affected business rule.

## III. Evidence-based development

Do not claim a feature or test passed without execution and review. Record failures and limitations. Illustrative data is not evidence of a working knowledge base or backend.

## IV. Zero runtime API cost

The website must work without an LLM API, paid API or cloud subscription. Coding agents are development tools only.

## V. Data integrity

Preserve learning history and stable knowledge IDs. Use migrations for schema changes. Verify backup and restore. Never silently replace a missing user database with an empty one.

## VI. Maintainability

Avoid duplicate business logic, redundant documents, unused dependencies and dead code. Keep content separate from application code.

## VII. Learner experience

Keep the interface clear, calm and knowledge focused. Avoid dashboard clutter and unnecessary navigation. Verify responsive and accessible controls.

## VIII. Expandable knowledge

Allow approved content to be added through content management without changing source code or losing progress. Preserve content versions where needed to explain historical assessments.

## Review gate

Compare this draft with the complete Master Specification, resolve contradictions with the Product Owner, then create or update `.specify/memory/constitution.md` through the installed Spec Kit workflow. Do not mark this draft approved by default.
