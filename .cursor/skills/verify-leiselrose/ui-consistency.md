# UI consistency rules

Read [SKILL.md](./SKILL.md) first. These rules keep Studio and public controls on one pattern.

## Primary create CTAs

- Every primary create action uses `.btn.btn-primary`, the shared `--tap` height, `0 16px` padding, weight `650`, and a leading `+ ` prefix.
- Match `+ Add client` on `/studio/clients`. Use the same treatment for `+ Add set`, `+ Add appointment`, and `+ Add admin`.
- On searchable list pages, place the create CTA directly under the search field in `.studio-list-toolbar` with a `10px` gap and `.studio-create-cta` full width.
- A closed create disclosure is primary. The open hide action (`Hide add client`, `Hide add appointment`, `Hide add admin`) is secondary.
- `/studio/income` and `/studio/expenses` are not routes in this app. If they land later, they follow the same `+ Add ...` primary CTA rule.

## Button hierarchy

- **Primary filled (`.btn-primary`)**: the single main create or save action in a view or form (`+ Add ...`, `Save ...`). Never place two competing primary buttons side by side.
- **Secondary / outline (`.btn-secondary` or `.btn-ghost`)**: supporting actions, filters, cancel, close, hide, load more, secondary navigation, and toggles. `.btn-ghost` is the current outline treatment. `.btn-secondary` shares that style.
- **Ghost / subtle / danger**: inline links and dismiss or back actions stay ghost. Destructive delete, remove, unlink, cancel-appointment, and demote confirms use `.btn-danger`.

## Search, filters, and sort

- Clients, Sets, Appointments, SMS, and Lookbook use `SearchField`: `--tap` height, left search icon, sentence-case placeholder that starts with `Search`, and a screen-reader label.
- Keep sort and filter chips as secondary controls under the search and create row.
- Lookbook and Studio SMS put a `Filters` expander on the search controls. The expander uses the shared toggle, count badge, `aria-expanded`, and collapsible panel. SMS keeps that button on the same row as `#sms-search`.

## Wording

- Use sentence case on buttons, headings, tabs, pills, and empty states.
- `Add ...` opens or starts a new item. `Save ...` submits a form.
- Do not use leftover `Log ...`, `New ...`, `Schedule appointment`, or mixed Title Case on those controls.
- Proper nouns and acronyms stay intact: Lookbook, SMS, Leisel Rose.
- Set titles and freeform tags are silently sentence-cased on save. Only `Gel-X`, `3D`, `Y2K`, and `BIAB` are forced back to those capitals.
- Kickers may paint in uppercase through CSS. Assert the source sentence case, not the painted capitals.

## Out of scope for this pattern

- Do not change locked brand artwork.
- Do not change Studio bottom nav layout in `StudioNav.tsx` except label casing that this rule already covers.
- Tag, color, and vibe display labels live in the separate sentence-case tags work. Do not restyle those stored keys here.
