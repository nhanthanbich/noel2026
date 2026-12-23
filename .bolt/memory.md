# Project memory

## Product intent & audience

- Vietnamese-language greeting card / e-card builder app ("thiệp"): users design cards in a Studio editor, preview, and publish/share public card links.
- Core flows: Studio (create/edit cards), image upload, publish/save card, public card view page.
- Data layer is Supabase (Postgres + public-read, controlled-write storage bucket for card images).

## Brand personality & voice

- Friendly, warm Vietnamese UI copy; errors phrased politely (e.g., "Không mở được thiệp" instead of raw errors).

## Visual design & UX direction

- UI is dynamically rendered by a self-built rendering engine (`main.js` bootstraps; static drafts `card.html` and `boot.js` were removed in favor of dynamic generation).
- UX pattern: never let a missing/failed data connection blank the page — Studio, editing, and preview must remain functional; only publish/save and public card view degrade gracefully with clear friendly error screens.
- Favor defensive async initialization over top-level throwing code.

## Decisions, constraints & rationale

- Architecture: removed startup-time dependency on env config so a missing `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` no longer crashes the app; Supabase access is async and only surfaces errors where saving/publishing actually needs it.
- Supabase env vars were lost from the project/machine; user must reconnect the database via Bolt's database settings (no values stored in memory). Publishing and public card links do not work until reconnected.
- Storage: created a Supabase bucket for image uploads — public read, controlled/authenticated write.
- Cleanup: removed obsolete files after switching to the dynamic-rendering engine; fixed duplicate imports.
- Historical incident: a missing env file once caused an uncaught boot error and white screen; keep boot logic resilient to missing config.

## Open questions & assumptions

- Assume Supabase will be reconnected via Bolt database settings (env vars exist then); until then publish/share flows are degraded.
- Not yet inferred: exact card templates/design system details, auth model for editors (write access assumed controlled but mechanism unconfirmed).