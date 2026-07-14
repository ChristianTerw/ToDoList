# My To-Do List

A simple, private, digital to-do list to replace the paper one. Runs entirely
in your browser — no accounts, no servers, no internet required.

## Open it

Double-click **`index.html`** (or open it in any browser). That's it.

> Tip: bookmark it, or on your phone use your browser's "Add to Home Screen"
> so it opens like an app.

## What it does

- **Four categories** — Research, Teaching, Admin, and Wellness, each in its own
  color-coded column.
- **Prioritize by dragging** — grab the `⋮⋮` handle on a task and drag it up or
  down within its category. Top = most important. Works with a mouse or a
  finger on touch screens.
- **Task details** — click any task to add **notes** and break it into
  **subtasks** (a checklist). Move a task between categories from here too.
- **Check things off** — tick the box to mark a task done. Use **Show completed**
  in the header to reveal or hide finished tasks.
- **Recurring meetings & a calendar** — switch to the **Calendar** tab to add
  recurring events like *"Church, every Sunday"*. Supports weekly, every-other-
  week, monthly, and one-time events, each shown on a month grid.

## Your data

Everything is saved in **this browser only** (`localStorage`), so it stays
private to your device. It is not synced anywhere.

To move your list to another computer or phone, use **Data → Export backup** to
download a file, then **Import backup** on the other device.

## Where the code lives

| File | Purpose |
|------|---------|
| `index.html` | Page structure and dialogs |
| `styles.css` | Styling (light & dark, responsive to phone screens) |
| `js/store.js` | Data layer — the single source of truth |
| `js/recurrence.js` | Turns recurrence rules into calendar dates |
| `js/calendar.js` | Renders the month calendar |
| `js/app.js` | Ties the UI to the data |

### Adding cloud sync later

All reads and writes go through `js/store.js` — nothing else touches storage
directly. To sync across devices later, only `load()` and `persist()` in that
file need to point at a cloud backend (e.g. Supabase); the rest of the app is
unchanged.
