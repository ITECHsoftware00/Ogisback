# Dashboard inbox

User requests messaging separate from Work, opened over the dashboard from a visible inbox button. Preserve OgisBack branding and simple navigation. User withdrew recording/bottom-action exploration; this iteration focuses on conversations and replies.

Use a persistent app-level inbox provider and native modal dialog: list/search/unread filter left, selected conversation and composer right, single pane on mobile. Closing returns to the underlying page. Query parameters make links work and browser back dismisses the inbox. Keep drafts in memory per conversation across closes and navigation, clear across account/role changes. Creator and brand use the same inbox. Work has three sections. Existing message URLs redirect to the dashboard with the inbox open. Pitch success opens the conversation overlay.

Realtime events refresh participant-scoped conversations and thread messages; an unobtrusive side notification opens the correct thread. Read counts use role-specific schema columns. Add server unread bookkeeping and race-safe mark-read RPC in migration; do not auto-apply remote schema. Existing text replies require no migration. No financial transactions or recording features are added.
