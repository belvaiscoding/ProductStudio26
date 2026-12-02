# Serona: outside records, without the fax

A clickable demo of a portal that replaces faxing for hospital-to-hospital record requests. All patients, staff and hospitals are fake. Email, delivery and document parsing are mocked.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

Requires Node 22.5+ (uses the built-in `node:sqlite`). The database seeds itself on first load into `data/`.
To start over: **Demo controls → Reset demo data**, or stop the server and run `npm run reset`.

## How “login” works (demo)

There is **no password** in this clickable demo. Hospital SSO would replace this later (`src/lib/session.ts`).

1. Open **http://localhost:3000** — branded home screen.
2. Under **Continue as…**, tap a role (start with **Dana Brooks**, unit clerk).
3. You land on **`/requests`** (Mercy Ridge portal).
4. Switch roles anytime from the **top-right avatar menu**. Use **Back to sign-in** to return home.
5. Other-hospital (HSP2) staff never log in — they open a secure link from the mock inbox (`/r/<token>`).

## The two sides

- **Mercy Ridge (HSP1)**: the requesting unit. Home → pick a role → requests dashboard, new request, timeline, review & file, patient pages, notifications, mock inbox.
- **Other hospital (HSP2)**: no account. Opens a secure link (`/r/<token>`) from the mock email, sees what's requested and the signed UMRF, uploads records, marks them sent.

Nav: **Requests** · **Patients** · **Mock inbox**. Each role sees their own notifications and only patients they're on the care team for.

## A 3-minute demo script

1. **Sign in**: on the home page, continue as *Dana Brooks*. Dashboard at `/requests` — active requests sorted by wait time. Raymond Osei is overdue (not opened), Lucía Fernández's send bounced.
2. **Resend**: click *Resend* on Fernández. Open the request to pick a different verified contact instead.
3. **New request**: *New request* → Marisol Vega → *Prior abdominal surgery* preset → St. Agnes → *Use sample form* (or *Take photo* on a phone) → Send.
4. **Be HSP2**: on the request page click *Open HSP2's secure link*. The status flips to *Opened*. Pick *Scanned paper chart*, uncheck one item to create a gap, *Mark records sent*.
5. **Review**: back on Mercy Ridge, *Review & file*. Each document has a suggested label and confidence. Correct one if you like, *Confirm all*, *File to patient page*.
6. **Gap**: the patient page shows each requested item checked off, with the missing one in red.
7. **Flag**: switch to *Dr. Priya Raman* → *Flag records* → follow-up request is created, pre-filled. Switch back to a clerk and *Send now*.
8. **Share**: switch to *Dr. Owen Hart*, open Eleanor Whitfield: locked. Switch to anyone on her team → *Share with a teammate*.
9. **Search**: *Patients* (or the search box in the top bar) → type `3/14/1959`, `whitfield`, or `204318`. Results update as you type. As Dr. Hart, Eleanor shows up under *Not on your care team* with only her name and birth date.
10. **Request to join**: as Dr. Hart open Eleanor → pick *Consult* → *Request access*. Switch to *Dr. Priya Raman*: the dashboard shows *1 person wants to join a care team* → *Approve*. Hart is on the team and gets an alert.
11. **Wrong records**: as Dr. Raman open Grace Liu → *Wrong or missing?* → *Wrong patient* → *Flag*. The pages are quarantined (hidden, can't be opened) and a pre-filled follow-up is ready for the clerk.

## Finding patients and joining care teams

- **Search** matches name, birth date (`1959-03-14`, `3/14/1959`, `03-14-1959`, `3/14/59`) and MRN, ignores accents and capitals, and every word you type must match. Patients you're on the team for come first with full details. Everyone else shows **name and birth date only**, enough to confirm it's the right person.
- **Request to join** replaces the old dead end on a locked patient. The requester picks a reason (one tap), and the whole care team is notified. Anyone on the team can approve or deny from the patient page or their dashboard, and the attending gets a mock email (initials only). If a teammate shares access directly, the open request closes itself.
- **Wrong or missing records** is reason-first. *Wrong patient*, *Wrong dates*, *Missing pages*, *Unreadable scan*, *Something we asked for is missing*, or *Something else*. The reason sets "incorrect" vs "need more" and pre-selects what to ask for again. **Wrong patient** quarantines the received pages: the patient page hides them and `/api/files/<id>` refuses them (the signed UMRF still opens). The corrected records arrive on the follow-up request.

## Tests

```bash
npm test             # search, access requests, flag reasons, schema upgrade
npm run typecheck
```

Tests run in `.test-run/` with their own database, so they never touch your demo data.

## Demo controls (bottom-right button)

| Control | What it does |
| --- | --- |
| +1h / +4h / +12h / +24h | Fast-forwards the demo clock. Waiting timers and escalations update. |
| Escalation windows | Hours before Serona prompts a reminder (not opened / no records after opening). |
| HSP2 opens | Simulates the other hospital opening the link. |
| Delivery fails | Simulates a bounce on the selected request. |
| Sends paper-chart scan / electronic files | Simulates HSP2 uploading a sample packet. |
| Open HSP2's secure link | Opens the no-account HSP2 page. |
| Fail the next send | The next send or resend will bounce. |
| Reset demo data | Re-seeds everything and resets the clock. |

## Where the real things plug in

| Concern | Mock today | Replace in |
| --- | --- | --- |
| Login / roles | Cookie + user switcher | `src/lib/session.ts` |
| Who can approve care-team requests | Anyone already on the team | `decideAccess` in `src/lib/workflow.ts` |
| Email | Rows in `emails` (mock inbox) | `src/lib/services/email.ts` |
| Secure-link delivery | Fails only when armed | `src/lib/services/delivery.ts` |
| Document parsing | Keyword/title heuristics on PDF text, filename fallback | `src/lib/classifier/` (implement `DocumentClassifier`) |
| File storage | Local `data/uploads` | `src/lib/services/storage.ts` |
| E-signature for consent | Uploaded photo/PDF of the paper UMRF | `createRequest` in `src/lib/workflow.ts` |

All state changes go through `src/lib/workflow.ts`, which writes the audit log, notifications and emails.

## Visual identity (Phase 0)

Brand concept: **calm light over hard data**. The pitch-deck iridescent aurora is atmosphere only (header band, HSP2 secure-link hero, locked/empty/filed/404 moments, `/styleguide`). Clinical work sits on mist with sharp surface cards and frost-line hairlines.

- **Fonts**: Fraunces (display + statement), Geist (UI), JetBrains Mono (codes, MRNs, times).
- **Themes**: Day / Night shift via `data-theme` on `<html>`, cookie `serona_theme`, toggle in the user menu. Follows `prefers-color-scheme` until overridden.
- **Signature UI**: `Aurora`, `FrostPanel`, `RouteLine`, `HeroStat`, `SheetStack`, `Field`, `TickNumber`, `Stamp` in `src/components/ui.tsx`.
- **Dev**: open `/styleguide` (not in nav) for tokens, type, primitives and motion. Run `node scripts/contrast-check.mjs` for WCAG AA pairs.

## Deploy to `serona.health` (Fly.io + Porkbun)

Production runs on **Fly.io** with a persistent volume for the SQLite file + uploads (so data survives redeploys — unlike Vercel’s `/tmp`).

**Prerequisites:** Fly.io account, `flyctl` installed (`brew install flyctl`), `serona.health` in Porkbun.

```bash
# 1. Create the app (uses Dockerfile + fly.toml; app name must be globally unique)
fly auth login
fly launch --no-deploy --region ord   # if prompted, confirm serona-health

# 2. Create the persistent volume (must match fly.toml primary_region)
fly volumes create serona_data --region ord --size 1

# 3. Deploy (builds remotely, so no local Docker needed)
fly deploy --remote-only

# 4. Check the built-in URL is live
fly status
fly logs
#   https://serona-health.fly.dev
```

**Porkbun DNS (point the domain at Fly):**
1. Porkbun → Domain Management → `serona.health` → **DNS**
2. Add `A` / `@` → the IPv4 shown by `fly ips list` (apex)
3. Add `CNAME` / `www` → `serona-health.fly.dev` (Fly’s CNAME; if Fly shows `serona-health.fly.dev`, use that)
4. Wait 5–30 min for propagation, then attach the domain in Fly:
   ```bash
   fly certs add serona.health -a serona-health
   fly certs add www.serona.health -a serona-health
   ```
   Fly auto-issues Let’s Encrypt HTTPS. Don’t change nameservers — keep Porkbun DNS and just add those records.

**Updates:** `git push` then `fly deploy --remote-only` from the repo. DB seeds automatically on first boot (empty `users` table).

**Config files:** `Dockerfile` (Node 22, standalone), `fly.toml` (mounts `/app/data`), `next.config.ts` (`output: "standalone"`), `SERONA_DATA_DIR` env (see `src/lib/db/index.ts`).

## Decisions made along the way

- Added a **Filed** status after *Records sent*, for when labels have been confirmed and documents are on the patient page.
- Follow-ups from a flag are created as **Ready to send** drafts so the unit clerk sends them with one tap.
- Only nurses and doctors can flag records. Anyone on the care team can share access, and anyone on it can approve a request to join.
- Wrong-patient records are quarantined, not deleted, so the hospital can still audit what arrived. Only the signed UMRF stays openable.
- Non-members see name and birth date in search, never MRN, room, diagnosis or request status.
- Emails only include patient initials. Details are behind the secure link.
- Visual system matches the pitch deck: violet leads, rose warns, aurora only where listed, no teal/orange or Inter.
