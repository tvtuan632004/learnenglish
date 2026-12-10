# Agent guidance

- Read the complete Master Specification, `docs/MASTER_SPEC.md` (V0.5), before designing or implementing product features. It is the single source for product scope and business rules.
- Follow the approved product scope, technology stack and storage strategy in the Master Specification. Ask the Product Owner about business-rule, assessment, unlock, storage or scope changes.
- For significant features, use Spec Kit's constitution, specify, clarify, plan, checklist, tasks, analyze, implement and converge gates. Codex invokes generated skills with `$speckit-...` in chat; they are not shell commands.
- `.specify/memory/constitution.md` (ratified v1.0.0) holds the canonical principles.
- `docs/PHASE_00.md` records the verified environment. `docs/roadmap.md` holds the P0 feature order and the open Product Owner decisions. Update both with evidence rather than guessing.

## Checkpoint and resume protocol

Resume, don't restart. Build less, solve more, verify everything.

**Sources of truth.** The active feature's `tasks.md` (see `.specify/feature.json`) tracks progress. `docs/handoff.md` is the single, short handoff file: update it in place and never create additional handoff files. Use Git, Spec Kit and this handoff only; do not add checkpoint frameworks, agent databases or automation services.

**Checkpoint continuously.** Do this after every task or stable group of changes, not at the end of a session, because a session can end at any moment.

- Update `tasks.md` and `docs/handoff.md`. Record the verified test results, any in-progress work, blockers and the next task.
- Make a Git commit at stable points. Never commit secrets, personal data or unneeded generated artifacts.

Git needs a per-command ownership override: `git -c safe.directory=C:/Setup/EnglishWorkspace ...`.

**Resume procedure.** Follow it at every session start or after an interruption, and whenever the request is "Continue", "Resume" or "Tiếp tục".

1. Read `AGENTS.md`, the constitution, `docs/MASTER_SPEC.md` and `docs/handoff.md`.
2. Identify the active Spec Kit feature, then read its `spec.md`, `plan.md` and `tasks.md`.
3. Check Git status, the diff and the latest commit.
4. Compare the documents with the actual code. Do not assume a previous report is accurate: verify completed tasks and inspect unfinished changes.
5. Re-run the relevant checks, then continue with the highest-priority unfinished task.

Do not re-initialize the project, reinstall working dependencies, or redo verified features. Do not ask the Product Owner again for information already stored in the repository.

**Continue autonomously.** Work through eligible tasks in dependency order and fix implementation errors. Run the checks and record the checkpoints. Run Spec Kit Analyze and Converge at their quality gates, and check for overengineering and repository bloat. Do not stop for minor technical decisions, or after only reporting progress. When blocked, continue other safe, independent tasks. Never bypass the sandbox, usage limits or required approvals.

**Stop only when** Foundation V0.1 is complete and tested, a real blocker cannot be resolved, a significant business decision is needed, a required permission or approval is missing, or execution is no longer allowed. Do not expand into the Knowledge Base or IELTS without approval.
