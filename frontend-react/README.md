# Veritix — Kaigi Frontend (React + Vite)

> Mobile-first React 18 + TypeScript + Tailwind 3 app in the **Kaigi** design system: escrow-protected RSVPs and tickets, QR passes, wallet and calendar export, in-app notifications and followable host pages.

---

## 1. Kaigi Design System

| Token | Value |
| :--- | :--- |
| Surfaces | `#FFFFFF`, fills `#F4F5F6` |
| Ink / muted | `#131517` / `#737577` |
| Hairlines | `#EBECED` (`--line`), `#DCDDDE` (`--line-2`) |
| Type | Inter (UI), Instrument Serif (accents), Bricolage Grotesque (posters), Space Mono (codes, tickets) |
| Posters | 8 pastel geometric `COVERS` (ring, half, circle, bars, square, dots) plus 10 designed poster templates (`TEMPLATES`, `designPosterInner`) in `src/lib/kaigi.ts` |

Component classes live in `src/index.css` (`.shell`, `.btn`, `.badge`, `.chip`, `.seg`, `.sheet`/`.drawer`, `.tabbar`, `.ecard`, `.tl`, `.mstack`, `.qr-frame`, `.qcard`, `.tbl`, ...). Shared React primitives are in `src/components/ui.tsx`: Poster, Sheet, PageBar, Avatar, Switch, Alert, Empty, TicketBadge, EscrowBadge and Toast. The app renders in a phone-width column (`.shell`, 480px) with a frosted floating tab bar. Host studio and admin use the wide shell (`.shell.wide`, 1080px).

---

## 2. Environment Variables

Variables are loaded dynamically via `import.meta.env` (configured in `.env` or `.env.local`):

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:8080` | URL for the Java Spring Boot Core Financial & RBAC Service |
| `VITE_PYTHON_SERVICE_URL` | `http://localhost:8000` | URL for the Python Geo-Verification & Fraud Microservice |
| `VITE_RAZORPAY_KEY_ID` | `rzp_test_antiscam_key_id`| Razorpay public Key ID for the Checkout SDK |
| `VITE_PORT` | `5173` | Local development port for the Vite server |

---

## 3. Routes

| Route | Screen |
| :--- | :--- |
| `/` | Home tab: upcoming / past timeline of your tickets (tap for the ticket sheet), "For you" posters |
| `/discover` | Discover tab: search, category and free / this-week chips, "Calendars" host rail with Follow, event timeline |
| `/notifications` | Notifications tab: grouped feed, unread filter, read-all; tapping opens the event, ticket or approval queue |
| `/profile` | Profile tab: tickets, following, notification preferences, host / admin links, log out |
| `/events/:id` | Event page: poster, host link, date / venue, calendar buttons, escrow card, "Who's coming", About, Location, Hosted by + Follow, and a CTA bar (Register / Request to Join / Get Tickets / View Ticket / Requested) |
| `/hosts/:hostId` | Public host page: avatar, tagline, bio, followers, Follow / Following, updates, upcoming and past events |
| `/tickets/:id` | Ticket deep link (used by emails, calendar entries and wallet passes) |
| `/checkin/:ticketId` | Haversine GPS check-in (client-side distance preview, server-enforced geofence) |
| `/report/:ticketId` | Live camera + GPS fake-venue report (EXIF-verified, crowd freeze) |
| `/host/events`, `/host/create-event`, `/host/kyc` | Host studio: overview + escrow countdown, guests with approve / decline and answers, host page editor and announcements; event creation with cover picker, approval toggle, free / paid tiers and the questions builder; KYC |
| `/admin`, `/admin/disputes`, `/admin/ledger`, `/admin/settings` | Compliance queues, disputes (freeze & refund / dismiss & release), audit ledger, platform settings |

`/wallet` redirects to `/`.

---

## 4. Key Flows

- **Registration sheet** (`components/RegistrationSheet.tsx`): tier picker, name and email, host questions (all 14 types), the guest-list visibility toggle, and "Total · all fees included". Free tiers call `POST /api/events/{id}/register`. Paid tiers open Razorpay checkout (simulated automatically when the order id starts with `order_sim_`) and then verify into escrow.
- **Ticket sheet** (`components/TicketSheet.tsx`): signed QR (`VTX1|ticketNumber|signature`, rendered with `qrcode`), ticket and escrow badges, **Add to Wallet** (`.pkpass`, or an `.ics` fallback when the server has no Apple certificates), Google Wallet, Google Calendar, `.ics`, GPS check-in, fake-venue report, directions and the escrow explainer.
- **Notifications** (`context/NotificationContext.tsx`): polls `/api/notifications/unread-count` every 30s and on window focus, and drives the dot on the tab bar and the bell.

---

## 5. Development & Build Commands

### Install Dependencies
```powershell
cd frontend-react
npm install
```

### Start Development Server
```powershell
npm run dev
```
The server will start at `http://localhost:5173`.

### Production Build
```powershell
npm run build
```
Generates an optimized, minified production bundle in `frontend-react/dist/`.

### Preview Production Build
```powershell
npm run preview
```
