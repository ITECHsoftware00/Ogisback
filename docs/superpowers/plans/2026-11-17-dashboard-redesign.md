# Dashboard Redesign Implementation Plan

> Use executing-plans for inline execution.

**Goal:** Improve Creator and Brand dashboard usability, responsiveness and functional feedback.
**Architecture:** Shared dashboard presentation components and CSS; existing page data queries and realtime subscriptions remain. One navigation definition powers desktop and mobile menus.
**Tech Stack:** React 19, Tailwind 3, Recharts, Supabase.
**Spec:** ../specs/2026-11-17-dashboard-design.md

## Constraints
Preserve existing uncommitted work and API contracts. No dependencies or deployment. Work in this checkout because the relevant dashboard changes are uncommitted here; do not reset or commit unrelated changes.

## Review focus
- Tablet navigation remains reachable.
- Empty accounts have useful first actions.
- Failed queries do not appear as genuine zero balances.
- Long names and large amounts fit mobile layouts.
- Keyboard controls and dark mode remain usable.

## Tasks
- [ ] Shared navigation and responsive shell: Sidebar.jsx, Navbar.jsx, DashboardLayout.jsx, dashboard.css. Verify destinations at 390/768/1440 and Escape behavior.
- [ ] Shared DashboardUI.jsx: metrics, order filter/list, chart, loading/error feedback. Verify active/all filtering and zero amounts.
- [ ] Creator and Brand Dashboard.jsx: preserve queries/subscriptions; rebuild composition and add retry. Verify populated/empty/failure states with isolated browser fixtures.
- [ ] Build, lint changed files, browser screenshots and independent code review. Record findings and verification.

## Ledger
Plan approved via user instruction to proceed with the presented scope. Implement inline without another approval round. Existing uncommitted dashboard work is the baseline.
