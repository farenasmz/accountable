# Spec: Accountable

What Accountable is and does today. This is the first document to read; the code, the tests and every review are measured against it. The stack is in `docs/TECH_STACK.md`, how to run it is in `docs/STATUS.md`, and the look follows the brand skill (`.claude/skills/brand/SKILL.md`). Each change to the product has its own folder in `docs/changes/`, and once a change is built this document describes the result.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

A business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

From the Dashboard and from any organization, contact or deal page, the salesperson can see which companies we deal with, who our contacts are, what's in the pipeline, what happened last with a customer and what needs doing next, without leaving Accountable for a spreadsheet or an inbox.

## Who uses it

- One salesperson at a small B2B business (for example a services, software or wholesale company), using Accountable on their own computer every day. They are not technical.
- Typical volume: tens of organizations, a few hundred contacts, a few dozen open deals and a few thousand activities. Every screen stays fast with ten times that.

## Not in the product

Sign-in, user accounts or several users; a record of who did what; a layout for phones; following the computer's own light or dark setting; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the Dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; use from any computer other than the one it runs on.

## The five sections

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals, and a combined timeline of everything that has happened with its contacts and deals, newest first.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them, including activities logged on their deals.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline.
- **Pipeline**: the deals as cards on a board, one column per stage.

## Records

- **Organization**: name, website, industry, notes. Has many contacts and many deals.
- **Contact**: first name, last name, email, phone, job title, organization, status (lead, qualified or customer). A lead is a contact with the lead status; there is no separate list of leads.
- **Deal**: name, organization, main contact, stage (New, Qualified, Proposal, Negotiation, Won or Lost), value in US dollars, probability of close, expected or actual close date.
- **Activity**: a note, call or email logged on a contact or on a deal, with a description, the date it happened and optionally a follow-up date and whether it is done. A fourth type, `stage_change`, is created only by the system.

## Requirements

Numbered so the plan of a change and its tests can refer to them.

**R1 Running it.** `npm run dev` starts the backend and frontend; the browser opens on the Dashboard. Works offline on Mac, Linux and Windows once Node.js and uv are installed. `npm run seed` resets to sample data; `npm run seed:empty` empties the database so the salesperson can start with their own records. A new database is filled with sample data on first start. Every change is saved: it is still there after a browser refresh and every time the app starts.

**R2 Tables.** Organizations, Contacts and Deals each have a table with a search box (matches name, plus email for contacts and organization name for contacts and deals), sortable column headings, an Add button, and Edit and Delete on each row. Add and Edit use a form in a side panel. Required fields are checked before saving, with a plain message beside the field. Every change is saved to the database immediately. Long tables draw the first 200 rows and offer "Show more"; search and sort still cover every record.

**R3 Organization required, and deleting.** A contact or deal must have an organization; it can't be created, or saved after an edit, without one. A contact or deal whose organization was deleted shows "No organization" and must be given one before its edit can be saved. A deal's main contact must work at the deal's organization: the contact picker lists only that organization's contacts, changing a deal's organization clears its main contact, and moving a contact to another organization removes them as main contact from deals of other organizations.

Deleting asks first. The confirmation names the record and says what will happen to linked records, with counts, for example "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept with no organization."
- Deleting an **organization** keeps its contacts and deals; they are shown as having no organization.
- Deleting a **contact** deletes its activities; its deals are kept, with no main contact.
- Deleting a **deal** deletes its activities, including its stage-change entries.

**R4 Contacts filter.** Status filter: All, Lead, Qualified, Customer, with a count on each.

**R5 Record pages.** Each record opens its own page (`/organizations/:id`, `/contacts/:id`, `/deals/:id`) with its details, linked records as links, and a timeline newest first. A contact's timeline shows activities on the contact plus those on deals where they are the main contact; an organization's shows all activities on its contacts and deals; a deal's shows its own, stage changes included.

**R6 Pipeline.** One column per stage. Drag a card between columns to change stage, or within a column to reorder; a card can be dropped anywhere in a column and the drop position is kept after a refresh. Each column header shows its count and total value, and for open stages its expected revenue; the board header shows the same for all open deals (not Won or Lost). Figures update as soon as the card lands, and a card is put back with a message if the server refuses the move. A "+" in each column adds a deal at that stage. Dragging also works by keyboard. Typing in "Search deals" shows only matching cards; totals still cover the whole board and cards can't be moved until the search is cleared.

**R7 Stage rules.** Each stage has a usual probability of close: New 5%, Qualified 15%, Proposal 35%, Negotiation 70%, Won 100%, Lost 0%. Changing a deal's stage (by drag or by edit) sets that probability and adds a `stage_change` activity ("Moved from Proposal to Negotiation"), which appears in its timeline and in recent activity. Moving to Won or Lost sets the close date to today, and moving to Won makes the main contact a customer if they aren't already. Moving out of Won or Lost keeps the close date and does not change the contact's status. A probability edited by hand is kept until the stage next changes. A deal created straight into Won or Lost gets today as its close date when none is given, and one created in Won makes its main contact a customer; creating a deal adds no stage-change entry.

**R8 Late deals.** A deal not Won or Lost whose close date is before today (closing today is not late) is late: a Raspberry "Late" badge in the Deals table and on its pipeline card.

**R9 Activities.** From a contact or deal page, log a note, call or email with a description, date and optional follow-up date. Activities can be edited and deleted. Only an activity with a follow-up date can be marked done. Stage-change entries can't be created, edited, given a follow-up, marked done or deleted by hand; they are deleted with their deal.

**R10 Dashboard.** Shows, from live data:
- A greeting by time of day with today's date, in the serif accent font.
- Four headline figures: open pipeline value, expected revenue (sum of value × probability for open deals), revenue won this month, and deals won this month. "Won" figures use the deal's close date.
- Line chart: revenue won per month, last 12 months (empty months as zero).
- Bar chart: deals won per month, last 12 months.
- Funnel: total value and count that have reached each open stage, with Won at the end. It is cumulative: a deal counts at every stage up to its current one. Lost deals are left out because the data does not record how far they got.
- Follow-ups: overdue (Raspberry) and due in the next 7 days, each with a Done checkbox and a link to its contact or deal. They stay until marked done.
- Recent activity: the latest 10 activities, including stage changes.

**R11 Sample data**, created relative to the day it is created: about 25 organizations across 6 industries, 120 contacts at every status, 40 deals at every stage (won and lost across the past 12 months, open ones closing over the next 3 months, 4 to 5 late), and about 500 activities with some follow-ups overdue and some due this week.

**R12 Formats and access.** English; money as `$12,500` (whole dollars in tables, cents only where entered); dates as `Dec 5, 2026`. Every action works by keyboard with a visible focus ring; text meets WCAG AA contrast in both light and dark mode.

**R13 Speed.** Each screen opens in under a second with the sample data and stays usable at ten times the volume. Lists are fetched in one request; charts are computed on the server.

**R14 Light and dark mode.** A toggle at the bottom of the sidebar, on every page, switches the whole app between light and dark mode: every screen, the charts and funnel, the Pipeline board, forms, side panels, dialogs and toasts. Light is the default and looks as it did before the toggle existed. The choice is saved in the browser and is still in place after a reload and every time the app starts; it is not saved in the database and does not follow the computer's own light or dark setting. The toggle is a button that works by keyboard, says which mode it will switch to, and tells screen readers which mode is on. The page never shows the wrong mode for a moment while it loads.

## Design

### Architecture

- **Backend** (`backend/`): FastAPI app with a JSON API under `/api`, Pydantic models for input and output, SQLAlchemy Core tables, a SQLite file at `data/accountable.db` (ignored by git; `ACCOUNTABLE_DB` points elsewhere, as the tests do). Business rules (stage rules, delete effects, sample data) live in the backend so the frontend can't get them wrong. The backend listens on port 8731.
- **Frontend** (`frontend/`): React + TypeScript + Vite. Libraries: React Router (pages), TanStack Query (data fetching and refresh after changes), TanStack Table (tables), Recharts (charts), dnd-kit (pipeline drag and drop, with keyboard support), React Hook Form (forms), date-fns (dates). Vite proxies `/api` to the backend in development. Fonts are bundled from npm, so nothing is requested from other hosts. Light and dark mode need no extra library: every color is a CSS variable defined once in `frontend/src/styles/tokens.css`, the dark values replace the light ones when the page has a dark mode marker, and no component sets a color of its own for either mode. The charts read the same variables. The chosen mode is kept in the browser's local storage.
- **Root**: `npm run dev` runs both with `concurrently`; `uv run` starts the backend.

### Data model

| Table | Columns |
|---|---|
| organizations | id, name*, website, industry, notes, created_at |
| contacts | id, first_name*, last_name*, email, phone, job_title, organization_id (null after its organization is deleted), status* (lead, qualified, customer), created_at |
| deals | id, name*, organization_id (null after its organization is deleted), contact_id, stage*, value* (cents), probability* (0–100), close_date, position* (order in its column), created_at |
| activities | id, type* (note, call, email, stage_change), contact_id or deal_id (exactly one), description*, occurred_at*, follow_up_date, done, created_at |

\* required. Organization is required by the API on create and update, but nullable in the table so deletion can keep contacts and deals. Indexes on every foreign key, `deals(stage, position)` and `activities(follow_up_date, done)`. Positions in a column are kept dense (0, 1, 2, …).

### API

- `GET/POST /api/organizations`, `GET/PUT/DELETE /api/organizations/{id}`; same for `contacts`, `deals`, `activities`.
- `GET /api/{kind}/{id}/delete-impact` returns the counts the confirmation dialog shows (organizations, contacts, deals).
- `GET /api/{kind}/{id}/timeline` for organizations, contacts and deals.
- `POST /api/deals/{id}/move` with `{stage, position}`: applies stage rules and reorders the column in one transaction.
- `GET /api/dashboard` returns every dashboard figure in one response.
- `PATCH /api/activities/{id}` with `{done}` for marking a follow-up done.
- `GET /api/health`.

Search and sort run in the browser, since the data set is small enough (a few hundred rows, a few thousand at ten times). Dates in "today" comparisons come from the server's clock; `ACCOUNTABLE_TODAY` overrides it for tests.

### Screens

- **Layout**: a left sidebar (white panel on the `#F0F4F5` page) with the Accountable name and the five sections; the current one has a Sea Green pill behind its label. At the bottom of the sidebar, below the sections, sits the light and dark mode toggle. There is no top bar. Content sits in white rounded panels with no outlines and no one-edge borders.
- **Dashboard**: headline figures in a row of four cards (numbers in JetBrains Mono), the two charts side by side, the funnel full width, then follow-ups and recent activity side by side.
- **Tables**: page title, search box and Add button on one line, the table in a panel, row actions on the right.
- **Record pages**: details panel on the left, timeline on the right; organization pages add contacts and deals lists.
- **Pipeline**: six columns that scroll sideways if needed; each header has a thin color bar in the stage color. Cards show deal name, organization, value, probability and close date; late cards carry the Late badge.
- Every screen has empty, loading and error states.

### Visual rules (from the brand skill)

- Instrument Sans for everything; Instrument Serif only for the dashboard greeting; JetBrains Mono for money, percentages and dates in tables.
- Midnight `#073B4C` text on light surfaces; page `#F0F4F5`; panels white, rounded (12px), no outline, a soft shadow at most.
- Primary buttons Sea Green with Midnight text; Delete in Raspberry with white text, using the darker shade `#C72554` so the text meets AA; links and info badges Cerulean.
- Stage colors, for fills, bars and badges with Midnight text: New Cerulean `#118AB2`, Qualified Marigold `#FFC145`, Proposal Coral `#F78C6B`, Negotiation light Sea Green `#83EACF`, Won Sea Green `#06D6A0`, Lost grey-blue `#9CB1B7`. Raspberry is kept for alerts only (late deals, overdue follow-ups, delete), so it never looks like a stage.
- Sea Green, Marigold, Coral, Cerulean and Raspberry are too light as text on white, so text and small icons use darker shades: Sea Green `#02705A`, Marigold `#8A5A00`, Coral `#A63F23`, Cerulean `#0B6E8F`, Raspberry `#C72554`.
- Chart series in order: Sea Green, Marigold, Coral, Cerulean. Pipeline and funnel use the stage colors. Gradients only for a light fill under the line chart.
- Labels are short and plain ("Add deal", "Log activity"); no exclamation marks; money always with `$`.

### Dark mode

Follows the brand skill: page `#04232E`, panels and cards black `#000000`, rounded and with no outline as in light mode. Text is Sea Mist `#CDD8DB`; secondary text and placeholder text are `#9FB4BB`. Columns on the Pipeline board use `#021A22`. Soft fills (fields, the secondary button, row hover) use `#133A48`. Side panels and dialogs sit on a slightly lighter `#0A2A35`, so they stand out from the dimmed page.

A brand color is never both a text color and a fill under one token, so lightening a text color for the dark surfaces cannot change a button or badge.

- **Text colors change with the mode.** Body and secondary text as above. Links and information text: Cerulean `#4DB8DC`. Errors and overdue items: Raspberry `#FF7A98`. Sea Green `#06D6A0`, Marigold `#FFC145` and Coral `#F78C6B` are bright enough to be used as they are for text and small icons on dark surfaces.
- **Fills that carry fixed text stay the same in both modes.** The primary button is Sea Green with Midnight text. The Delete button, the Late badge and the error toast are Raspberry `#C72554` with white text (5.5:1). Stage fills, bars and badges keep their colors, with Midnight text on the fills.
- **The pressed filter chip and the toast invert with the mode.** Midnight fill with white text in light mode; Sea Mist fill with Midnight text in dark mode.
- Chart series and the funnel keep the same hues in both modes. Chart gridlines, axis text and tooltips take their colors from the surface tokens.
- The light fill under the line chart is a low-opacity Sea Green that works on a black panel.
- The soft shadows on panels and cards are dropped in dark mode, since they do not show on black. The shadows that lift a side panel, dialog, toast or dragged card over the page stay, in black.

### Testing

`npm test` runs all three suites and fails at the first suite that fails.

- **Backend (pytest)**: stage rules, probability rules, delete effects and counts, validation, dashboard figures, timelines, sample data dates.
- **Frontend (Vitest)**: money, date and late-deal formatting; table search and sort; pipeline totals; contrast of the brand tokens in both light and dark mode; the chosen mode is saved and restored; no color outside `tokens.css`.
- **End to end (Playwright with Chrome)**: the behavior of every section above, on a separate test database (`data/e2e.db`), checking for console errors. They include switching to dark mode on every page and checking that it stays after a reload.
