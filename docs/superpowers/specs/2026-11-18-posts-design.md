# Unified Posts workspace

Status: Approved by user on 2026-11-18

## Intent
Combine My Content and New Post into one easy-to-navigate Posts section. Use the user's Fiverr gig-management reference for the list-to-create workflow, while retaining OGISBACK's existing dashboard styling and content-post model.

## Approach
Use one Posts sidebar entry with a listing and a nested creation flow. A permanently visible editor would crowd the content library; separate sidebar entries retain the duplication the user wants removed. Keep existing URLs usable and mark Posts active throughout creation.

## Listing
Title: Posts. Primary action: + Create post. Show All, Published and Drafts tabs with real counts, search by caption, and content-type filtering. Present thumbnail, caption, type, status, date and existing engagement data in a clear responsive list. Preserve viewing and deletion with confirmation. Text posts have a text preview rather than a broken image. Include loading, error, retry and empty states.

## Creation
Create post opens within the Posts section, with Back to posts and a clear Media → Details → Review progression. Media supports existing image/video uploads and text-only posts. Details contains caption, tags and location. Review shows the post before an explicit Publish post or Save draft action. Back navigation between stages preserves entered values. Only report a successful save when persistence succeeds. After success, return to the refreshed Posts list.

## Scope and constraints
Reuse React, Tailwind, the dashboard shell, authentication and existing Supabase/storage functions. Retain real supported media behavior. Do not add gig pricing or purchasing. Do not imply social-network distribution or scheduling merely from saving platform metadata; those integrations are outside this change. No other sidebar sections are redesigned in this step. Existing draft records are listed; resuming/editing saved records is a separate capability unless included during implementation planning.

## Validation
Check sidebar navigation, old URLs, filtering, status counts, text/media previews, empty/error states, creation-stage validation, returning to the list and mobile layout. Verify build and relevant lint. Use a safe test environment for any persistence test; do not publish real content merely for verification.
