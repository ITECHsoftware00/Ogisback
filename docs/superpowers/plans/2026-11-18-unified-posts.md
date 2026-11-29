# Unified Posts Implementation Plan

> Execute inline with executing-plans. Track each task below.

**Goal:** One Posts workspace with a list and guided creation.
**Architecture:** Keep existing routes and dashboard shell. Extract small post helpers and shared media preview, then rebuild Feed and NewPost using existing persistence.
**Tech Stack:** React 19, Tailwind 3, CSS, Supabase; no new dependencies.
**Spec:** ../specs/2026-11-18-posts-design.md (approved by user).

## Global constraints
Retain existing user dashboard changes. Keep current checkout because the running app contains those uncommitted changes. Keep old URLs working. No live publishing as a test. No scheduling or external publishing claims.

## Review focus
Text-only records render without broken media. Drafts are not counted as published. Mixed carousels select correct media. Failed saves retain inputs. Navigation does not silently discard work.

### Task 1: Posts list and navigation
- [x] Add behavior tests for combined caption/type/status filters and legacy statuses.
- [x] Implement helpers in src/lib/posts.js and responsive Feed.jsx, shared PostMedia.jsx, and posts.css.
- [x] Replace duplicate sidebar links with Posts and retain active navigation for the composer.
- [x] Verify filter tests and empty/error states.

### Task 2: Guided composer
- [x] Test media classification/validation and text-only publish eligibility.
- [x] Rebuild NewPost.jsx as Media, Details, Review; retain uploads, multiple media, video cover capture, caption/tags/location and explicit draft persistence.
- [x] Add submission locking, actual progress, input preservation after failure, and leave confirmation.
- [x] Verify stage navigation and media/text review without live publishing.

### Task 3: Validation
- [x] Run behavior tests, build, scoped and full lint (report pre-existing failures separately).
- [x] Inspect desktop/tablet/mobile, dark mode, and navigation in browser.
- [x] Fresh review and address important findings.

## Decisions and progress
- Reuse current checkout rather than isolating away from the existing dashboard changes (workspace preference).
- Implement inline; user has authorized proceeding with the approved design.
- Remove preview-only filter/trim/aspect tools because the old uploader never persists their edits. Keep functional video cover capture. This prevents review differing from the saved post.

## Verification results
- 9 Node behavior tests passed.
- Production build passed; existing large-bundle and stale Browserslist warnings remain.
- All changed app files passed scoped ESLint. Source-wide ESLint reports 106 errors and 11 warnings in existing, out-of-scope files.
- Design source lint: 0 FAIL, 0 WARN.
- Production browser regression passed at 1440, 768 and 390 pixels; no horizontal overflow. Checked status/search, preview/Escape, browser Back cancellation, failure retention and draft save with intercepted backend requests. No real posts published.
- Fresh reviewer identified history navigation, dialog StrictMode lifecycle and .ogv carousel detection issues; all fixed and regression-checked.
- Ruling: App uses React Router's data-router wrapper (existing route tree retained) so useBlocker can protect SPA navigation; manual history interception was replaced after a failing browser check.
- Ruling: Existing support launcher flows after Posts content to avoid obscuring mobile actions.
- No commits or external publication performed; working tree retains the user's prior changes.
