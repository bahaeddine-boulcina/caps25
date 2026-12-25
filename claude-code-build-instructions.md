# Build Instructions: Trek Marathon Subscription Form

## Project Goal

Build a simple, elegant, single-page website where people can subscribe to a trek marathon by filling out a form. The page must work well on both desktop computers and mobile phones, and it must be available in three languages: **French**, **Arabic**, and **English**.

**Brand name**: **TREK** (all caps) — used for site title, page titles, and dashboard title.

## Required Form Inputs

The subscription form must contain exactly these fields for now:

| Field | Type | Notes |
|-------|------|-------|
| First name | text input | Required |
| Last name | text input | Required |
| Date of birth | date input | Required, must be a valid date in the past |
| Payment proof | file input (image only) | Required, accept images only (jpg, jpeg, png, webp) |

## Design & Layout Requirements

- **Simple and elegant**: clean layout, generous whitespace, subtle colors inspired by trekking/nature (earthy greens, deep blues, warm neutrals), soft shadows, rounded corners.
- **Responsive**: single stacked column on phones; side-by-side or grid layout on larger screens where it improves readability. Touch-friendly targets (minimum ~44px tap height).
- **Arabic support**: full right-to-left (RTL) layout when Arabic is selected — mirror the form, labels, alignment, and direction. Use a font that supports Arabic script (Noto Sans Arabic).
- **Language switcher**: visible, easy-to-use control to toggle between French (`fr`), Arabic (`ar`), and English (`en`). Remember the user's choice (e.g., in `localStorage`).
- All visible text (labels, placeholders, buttons, validation messages, footer) must be translated into all three languages.

## Validation & Safe Checks (Client-Side)

Before the form can be submitted, enforce these checks:

1. **First name** — required, letters only (plus spaces, hyphens, apostrophes), 2–50 characters.
2. **Last name** — required, letters only (plus spaces, hyphens, apostrophes), 2–50 characters.
3. **Date of birth** — required, must be a real date, must be in the past, and the subscriber must be at least 8 years old (reasonable minimum for a trek marathon).
4. **Payment proof** — required, must be an image file (accept `image/*`), recommended max file size ~5 MB.

If any check fails:
- Prevent submission.
- Show a clear, translated error message tied to the specific field.
- Do not submit invalid data.

## Input Feedback Styling (Elegant, Non-Default)

Do **not** rely on browser default validation bubbles or default `:invalid`/`:valid` styling. Build custom, elegant feedback:

- Each input gets a wrapper with a custom focus ring (soft glow, brand color).
- **Error state**: subtle red/tinted border or underline, small translated error message under the field in a matching tone, small warning icon next to the field.
- **Success state**: subtle green tint when a field passes validation after being touched.
- **Focus state**: clear outline/ring for keyboard accessibility.
- Smooth transitions (e.g., 200–300ms) for border color and message appearance.
- Feedback appears only after the user interacts with the field (blur or input), not on page load.

## Submission Behavior

- On valid submission, show a translated success message (e.g., "Thank you for subscribing!") and optionally reset the form.
- For now, no backend is required — log the form data to the console and show the success UI. Note in the code where a backend endpoint would be wired later.
- The image file does not need to be uploaded anywhere yet; just validate it and reference it (e.g., `File` object, preview thumbnail optional but nice).

## Admin Dashboard — Registered Candidates

Build a separate dashboard page (or section) for the admin to view all registered candidates. Because there will be many subscribers, the dashboard must make it easy to scan, search, and review each person's information and payment proof.

### Requirements

- **Candidate list**: show every registered subscriber in a clean card grid with: first name, last name, date of birth, submission date, and payment-proof thumbnail.
- **Payment proof thumbnails**: constrained to **70px × 70px** with `object-fit: cover` so large uploads never break the layout.
- **Candidate card spacing**: candidate name/title has inner padding so it's not flush against the card edge (mirrored for RTL).
- **Search & filter**: a search box to filter candidates by first name, last name, or date of birth.
- **Detail view (modal)**: clicking a candidate opens a modal showing full details and a larger version of the payment proof image.
  - Modal title ("Candidate Details") has **top margin** and **left padding** (right padding in RTL) so it's not flush against the modal edge.
- **Responsive**: the dashboard must work on both phones and PCs — on small screens, use stacked cards; on desktop, wider layout.
- **Three languages**: all dashboard labels, buttons (including "View Details"), search placeholders, and status text must be translated into French, Arabic, and English, with RTL support for Arabic.
  - Language switcher must re-render the candidate list so "View Details" buttons update immediately.
- **Data storage**: for now, store submissions in `localStorage` so they persist across page reloads during development. Note clearly in the code where a backend API would replace this later.
- **Admin access**: a link/button on the subscription page to reach `dashboard.html`. Note where admin auth would be added later.

### File structure

```
/trek
  index.html          # Public subscription form
  dashboard.html      # Admin dashboard (registered candidates list + payment proofs)
  style.css           # Shared responsive + RTL + feedback styling
  script.js           # Form validation, language switching, submission
  dashboard.js        # Dashboard rendering, search, image preview modal
  claude-code-build-instructions.md  # This file
```

## Backend & Database (Next Phase)

After the frontend is complete, add a backend with database persistence:

### Recommended Stack
- **Node.js + Express** (or FastAPI if Python preferred)
- **Prisma ORM + PostgreSQL** (type-safe, easy migrations)
- **Docker** for local development (`docker-compose.yml` with PostgreSQL + API)
- **Deployment**: Vercel/Netlify (frontend) + Render/Railway/Fly.io (API + DB), or all-in-one on Render/Railway

### API Endpoints Needed
| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/submissions` | Create new subscription (multipart/form-data for image) |
| `GET` | `/api/submissions` | List all submissions (with pagination, search, filter) |
| `GET` | `/api/submissions/:id` | Get single submission with payment proof |
| `PATCH` | `/api/submissions/:id` | Update payment status (verified/pending/rejected) — for future admin actions |

### Database Schema (Prisma)
```prisma
model Submission {
  id            String   @id @default(cuid())
  firstName     String
  lastName      String
  dateOfBirth   DateTime
  submittedAt   DateTime @default(now())
  paymentProof  String   // Base64 data URL or stored file path/URL
  paymentStatus String   @default("pending") // pending, verified, rejected
}
```

### Frontend Integration
- Replace `localStorage` writes in `script.js` with `fetch('/api/submissions', ...)`
- Replace `localStorage` reads in `dashboard.js` with `fetch('/api/submissions')`
- Payment proof image: send as base64 data URL (simple) or multipart/form-data (production)
- Keep all client-side validation as a first line of defense

## Tech Stack (Current Frontend)

- Plain HTML5, CSS3 (custom properties/variables), and vanilla JavaScript — no build step, no framework, so it's easy to host anywhere.
- One HTML file, one CSS file, one JS file per page.
- Use CSS custom properties for colors, spacing, and breakpoints so theming is easy to adjust.

## File Structure to Create

```
/trek
  index.html          # Public subscription form
  dashboard.html      # Admin dashboard
  style.css           # Shared responsive + RTL + feedback styling
  script.js           # Form validation, language switching, submission
  dashboard.js        # Dashboard rendering, search, image preview modal
  claude-code-build-instructions.md  # This file
```

## Implementation Checklist for Claude Code

### Frontend (Done — Verify)
- [x] Scaffold `index.html`, `style.css`, `script.js`
- [x] Add all four form inputs with labels and translated placeholders
- [x] Build language switcher (fr / ar / en) with persisted preference
- [x] Implement RTL layout for Arabic (dir="rtl", mirrored spacing/text-align)
- [x] Make layout responsive (mobile-first, breakpoints ~640px and ~1024px)
- [x] Implement all validation rules with translated error messages
- [x] Build custom elegant input feedback (focus, error, success states)
- [x] Handle form submission: validate, prevent invalid submit, show translated success message, log data to console
- [x] Test on narrow (phone) and wide (desktop) viewports
- [x] Verify Arabic RTL reads correctly
- [x] Scaffold `dashboard.html` and `dashboard.js`
- [x] Render all registered candidates in a card grid with names, DOB, submission date, and payment proof thumbnails (70×70px constrained)
- [x] Add search box to filter candidates by name or date of birth
- [x] Add payment-proof preview (thumbnail in list, larger preview in modal on click)
- [x] Make dashboard responsive (cards on phones, wider on desktop)
- [x] Translate all dashboard text into French, Arabic, and English (RTL for Arabic)
- [x] "View Details" button translates when language changes (re-renders list)
- [x] Candidate card title has inner padding (not flush against edge)
- [x] Modal title has top margin and left/right padding (RTL-aware)
- [x] Link dashboard from the subscription page (and note where admin auth would go)

### Backend (Next)
- [ ] Initialize Node.js project (`package.json`, TypeScript config optional)
- [ ] Add Prisma schema with `Submission` model
- [ ] Create Express server with endpoints above
- [ ] Add `docker-compose.yml` (PostgreSQL + API)
- [ ] Wire frontend `fetch()` calls to API endpoints
- [ ] Handle image upload (base64 or multipart)
- [ ] Add environment config (`.env.example`)
- [ ] Test full flow: submit form → appears in dashboard → modal shows proof

## Notes

- Keep code well-commented and organized so it's easy to extend later (more fields, backend integration, additional languages).
- Prioritize accessibility: label every input, use semantic HTML, ensure keyboard navigation works, maintain sufficient color contrast.
- All translations live in JS objects (`translations` in `script.js` and `dashboard.js`) — keep them in sync.
- The frontend currently uses `localStorage` — clearly mark where API calls replace it.