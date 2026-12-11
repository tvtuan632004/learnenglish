# Feature Specification: Editorial UI Baseline

**Feature**: 004 | **Created**: 2026-12-11 | **Status**: Product Owner approved for implementation; final UI review pending

## User Scenarios & Testing

### US1 — Navigate a calm learning workspace (P1)

A signed-in Learner moves among Home, Grammar, Vocabulary, Tips & Tricks, IELTS and My Learning through a clear six-item primary navigation. Account, Settings and administration remain secondary. The learner can read the illustrative screens at desktop and narrow widths.

**Acceptance**: all six entries navigate to their intended screens; focus is visible; the narrow menu opens, closes and preserves access; no clipped horizontal content at 500 px.

### US2 — Understand what is real and what is illustrative (P1)

A learner sees clearly labeled demo lessons and words. Unavailable learning records or future functions present a truthful empty or coming-soon state. Service failures show an error and Retry action. No preview makes claims about an approved content package, assessments or progress.

**Acceptance**: Home, Grammar, sample lesson, Vocabulary, sample word, Tips, IELTS and My Learning each have a complete illustrative layout; loading, error and empty states are legible.

### US3 — Manage the local account and storage (P2)

An Admin can find Account and Storage & Backup under Settings; a Learner sees a clear access message on the storage screen. Authentication, backup success and failure have readable feedback.

**Acceptance**: login, account, settings, content placeholder and storage screens work at desktop and narrow widths; Admin can create a backup; Learner cannot.

### Edge cases

- Direct URL and browser refresh remain usable after authentication.
- A missing API, empty demo response or unavailable backup drive does not produce a broken layout.
- Long file paths and backup identifiers wrap without horizontal overflow.
- Dark mode and keyboard focus remain readable.

## Requirements

- **FR-001**: Primary navigation MUST contain exactly the six approved entries and keep Settings, Account and Admin outside it.
- **FR-002**: The UI MUST retain Editorial Workspace V4's paper/ivory/forest/sage/ink direction, generous spacing, restrained cards and readable editorial type.
- **FR-003**: All current illustrative screens and Account, Settings and Storage MUST support desktop and narrow layouts without horizontal overflow.
- **FR-004**: Loading, empty, error, locked/access-denied and success states MUST be clear, with usable Retry where a local service can fail.
- **FR-005**: Demo content MUST be labeled; IELTS remains Coming Soon; content management and search functionality MUST not imply an approved schema or backend that does not exist.
- **FR-006**: Keyboard navigation MUST show visible focus; controls need accessible names; light and dark themes MUST preserve readable contrast.
- **FR-007**: Frontend styling MUST use Tailwind consistently for shared layout/tokens and a single small component stylesheet for editorial details; avoid competing duplicated rules.
- **FR-008**: Screen implementation MUST be organized by useful modules rather than one dense App component.
- **FR-009**: Browser verification MUST cover routes, roles, theme, narrow navigation and screenshots for Product Owner review.

## Success Criteria

- **SC-001**: Browser smoke traverses all 12 current routes and completes login, Admin backup, Learner access denial and logout.
- **SC-002**: Screenshots at 1440 × 900 and 500 × 844 show no horizontal overflow on representative screens.
- **SC-003**: Keyboard focus and light/dark themes are visibly usable on the representative screens.
- **SC-004**: Product Owner receives screenshots and reviews the UI before the baseline is marked accepted.

## Assumptions and boundary

Feature 002 and 003 APIs are the only live application workflows in this feature. Learning content remains illustrative until the source audit and content schema are approved. The final typography choice and full learning workflows are subject to Product Owner review; this feature does not invent content or business rules. No new dependency or backend service is required.
