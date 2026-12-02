# Serona: outside records, without the fax

A portal that replaces faxing for hospital-to-hospital record requests. The seed data (patients, staff, hospitals) is fictional. Email delivery and document parsing are stand-in services; see *Where the real things plug in*.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

Requires Node 22.5+ (uses the built-in `node:sqlite`). The database seeds itself on first load into `data/`.
To start over, stop the server and run `npm run reset`.

## Signing in

**Mercy Ridge staff** pick their account on the home page (no password yet; hospital SSO replaces this in `src/lib/session.ts`). Start with **Dana Brooks**, unit clerk. Switch accounts from the top-right menu.

**Other hospitals** open the secure link from their email (`/r/<token>`). They land on a page with the requesting hospital's name (no patient details) and can **create an account or sign in** before the request opens. Accounts live in `portalAccounts` (scrypt-hashed passwords, signed session cookie; the signing key is `SERONA_SECRET` or, if unset, a random key stored in the data directory). *Continue without an account* skips it for that one link.

## The two sides

- **Mercy Ridge**: the requesting unit. Requests dashboard, new request, timeline, review & file, patient pages, notifications, inbox.
- **Other hospital**: secure link, sign in or create an account, see what's requested and the signed Universal Medical Request form, upload records.

Nav: **Requests** · **Patients** · **Inbox**. In the inbox, *Inbox* and *Sent* split the messages by direction. Each person sees their own notifications and only the patients they're on the care team for.

## A 3-minute walkthrough

1. **Sign in**: on the home page, continue as *Dana Brooks*. Dashboard at `/requests` — active requests sorted by wait time. Raymond Osei is overdue (not opened), Lucía Fernández's send bounced.
2. **Resend**: click *Resend* on Fernández. Open the request to pick a different verified contact instead.
3. **New request**: *New request* → Marisol Vega → *Prior abdominal surgery* preset → St. Agnes → *Generate the form* (or *Take photo* on a phone) → Send.
4. **Be the other hospital**: on the request page click *Open their secure link*, create an account, and upload a PDF. The status flips to *Opened*, then *Records sent* after you send.
5. **Review**: back on Mercy Ridge, *Review & file*. Each document has a suggested label and confidence. Correct one if you like, *Confirm all*, *File to patient page*.
6. **Gap**: the patient page shows each requested item checked off, with the missing one in red.
7. **Flag**: switch to *Dr. Priya Raman* → *Flag records* → follow-up request is created, pre-filled. Switch back to a clerk and *Send now*.
8. **Share**: switch to *Dr. Owen Hart*, open Eleanor Whitfield: locked. Switch to anyone on her team → *Share with a teammate*.
9. **Search**: *Patients* (or the search box in the top bar) → type `3/14/1959`, `whitfield`, or `204318`. Results update as you type. As Dr. Hart, Eleanor shows up under *Not on your care team* with only her name and birth date.
10. **Request to join**: as Dr. Hart open Eleanor → pick *Consult* → *Request access*. Switch to *Dr. Priya Raman*: the dashboard shows *1 person wants to join a care team* → *Approve*. Hart is on the team and gets an alert.
11. **Unrequested records**: open Nadia Rahman. Cedar Point sent a lab panel nobody asked for and skipped the pathology report. *Auto-request correct report* sends a follow-up for the missing report straight away, reusing the signed form.
12. **Wrong records**: as Dr. Raman open Grace Liu → *Wrong or missing?* → *Wrong patient* → *Flag*. The pages are quarantined (hidden, can't be opened) and a pre-filled follow-up is ready for the clerk.

## Finding patients and joining care teams

- **Search** matches name, birth date (`1959-03-14`, `3/14/1959`, `03-14-1959`, `3/14/59`) and MRN, ignores accents and capitals, and every word you type must match. Patients you're on the team for come first with full details. Everyone else shows **name and birth date only**, enough to confirm it's the right person.
- **Request to join** replaces the old dead end on a locked patient. The requester picks a reason (one tap), and the whole care team is notified. Anyone on the team can approve or deny from the patient page or their dashboard, and the attending gets an email (initials only). If a teammate shares access directly, the open request closes itself.
- **Wrong or missing records** is reason-first. *Wrong patient*, *Wrong dates*, *Missing pages*, *Unreadable scan*, *Something we asked for is missing*, or *Something else*. The reason sets "incorrect" vs "need more" and pre-selects what to ask for again. **Wrong patient** quarantines the received pages: the patient page hides them and `/api/files/<id>` refuses them (the signed UMRF still opens). The corrected records arrive on the follow-up request.

## Tests

```bash
npm test             # search, access requests, flag reasons, auto-request, portal accounts, schema upgrade
npm run typecheck
```

Tests run in `.test-run/` with their own database, so they never touch your real data.

## Internal test tools (off by default)

Set `SERONA_DEMO_TOOLS=1` to show a bottom-right panel for QA: it fast-forwards the clock and simulates the other hospital. Never set it in production.

| Control | What it does |
| --- | --- |
| +1h / +4h / +12h / +24h | Fast-forwards the demo clock. Waiting timers and escalations update. |
| Escalation windows | Hours before Serona prompts a reminder (not opened / no records after opening). |
| Other hospital opens | Simulates the other hospital opening the link. |
| Delivery fails | Simulates a bounce on the selected request. |
| Sends paper-chart scan / electronic files | Simulates the other hospital uploading a packet. |
| Open the secure link | Opens the other hospital's page. |
| Fail the next send | The next send or resend will bounce. |
| Reset data | Re-seeds everything and resets the clock. |

## Where the real things plug in

| Concern | Mock today | Replace in |
| --- | --- | --- |
| Login / roles | Cookie + user switcher | `src/lib/session.ts` |
| Who can approve care-team requests | Anyone already on the team | `decideAccess` in `src/lib/workflow.ts` |
| Email | Rows in `emails` (shown in the Inbox page) | `src/lib/services/email.ts` |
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
