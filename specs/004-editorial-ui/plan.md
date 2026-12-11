# Implementation Plan: Editorial UI Baseline

**Spec**: [spec.md](spec.md) | **Constitution**: v1.0.0

## Design and architecture

Keep the existing React/Vite/Tailwind foundation and current routes. Separate shell/navigation, shared status components, illustrative learning screens and account/storage screens so route wiring remains easy to inspect. Keep six main links in one constant. Use Tailwind's palette and layout utilities for shared structure; reserve a single formatted `styles.css` component layer for editorial artwork, typography and states. Consolidate colors and responsive rules rather than adding a second stylesheet or UI library.

The browser smoke starts disposable local services and uses Edge to capture login, learning, storage and narrow screenshots. Add checks for mobile menu, keyboard focus, theme and horizontal overflow. Preserve real authentication and backup behavior.

## Screen inventory and state contract

| Screen | Content/state | Interaction |
| --- | --- | --- |
| Login | form, busy, error | sign in |
| Home | demo lessons, service loading/error | Grammar, Vocabulary, Tips, My Learning |
| Grammar/library and lesson | labeled sample, service loading/error | open/back |
| Vocabulary/library and word | labeled sample, service loading/error | open/back |
| Tips & Tricks | labeled sample, service loading/error | browse |
| IELTS | P0 Coming Soon | return Home |
| My Learning | truthful empty state | browse demo |
| Settings | theme and secondary tools | toggle theme, navigate |
| Account | user/role, Admin Learner creation, feedback | create, logout |
| Content Management | future schema placeholder | none |
| Storage & Backup | Admin loading/error/list/success, Learner denied | manual backup, Retry |
| Unknown route | not found | return Home |

## Constitution check

I/II/VII: reuse Foundation, no knowledge schema, fabricated progress or IELTS implementation. III: browser and build gates. VIII: existing backend authorization is retained. IX: six main entries, accessibility, responsive, dark mode and Product Owner review. Technology: React/TypeScript/Tailwind; no extra library. No deviation.

## Quality gate

Run backend tests, frontend lint/type/build, browser smoke with representative screenshots, visual inspection of desktop/narrow/dark screens, Analyze, Converge and anti-bloat audit. Stop after providing screenshots for Product Owner approval; do not start Feature 005.

## Analyze, Converge and anti-bloat review (2026-12-11)

Requirements FR-001–FR-009 map to the implementation and executed checks: six-link count and 12 routes; screenshot review; desktop and 500 px overflow assertions; simulated demo/storage failures and Retry; Demo Content labels and distinct selected lesson/word; dark screenshot and computed keyboard focus outline; CSS palette variables plus Tailwind `@apply`; shell/shared/learning/account/storage modules; Admin backup and Learner denial. Backend pytest covers authorization and backup safety. No unresolved ambiguity or implementation gap remains inside Feature 004. SC-004 remains the separate Product Owner acceptance step.

Audit: no package or backend dependency was added, no second styling framework or stylesheet was added, and no generated build, credentials or screenshots are tracked. The formatted CSS is longer in lines but remains one 24 KB source sheet for all current screens; Tailwind handles common layout and shared palette tokens. No additional abstraction is needed.
