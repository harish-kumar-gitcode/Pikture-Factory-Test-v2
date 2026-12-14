# Pikture Factory — Full-Stack Platform (Next.js + MongoDB + Cloudinary)

A production-structured rebuild of the Pikture Factory management system: public site, Admin Panel,
and Vendor Panel, built on Next.js (App Router, JSX), Tailwind CSS, MongoDB/Mongoose, and Cloudinary.

The client dashboard supports booked events, private galleries, delivery stages, support and account settings.

## 1. Install

```bash
npm install
```

## 2. Environment variables

Copy `.env.example` to `.env` and fill in:

```
MONGODB_URI=            # MongoDB Atlas or local connection string
JWT_SECRET=              # any long random string
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
EMAIL_USER=pikturefactory@gmail.com
EMAIL_PASS=               # a Gmail App Password (not your normal password)
NEXT_PUBLIC_APP_URL=http://localhost:3000
SEED_ADMIN_NAME=Admin User
SEED_ADMIN_EMAIL=admin@pikturefactory.com
SEED_ADMIN_PASSWORD=changeme123
```

**Gmail App Password:** enable 2-Step Verification on the Google account, then generate an
App Password at https://myaccount.google.com/apppasswords — use that as `EMAIL_PASS`.

## 3. Create the first Admin login

```bash
npm run seed:admin
```

This reads `SEED_ADMIN_*` from `.env` and creates one Admin document. Log in at `/login/admin`,
then change the password immediately from **Settings**.

## 4. Run

```bash
npm run dev
```

- Public site: `http://localhost:3000`
- Admin login: `/login/admin`
- Vendor login: `/login/vendor`
- Client login: `/login/client`
- Vendor sign-up (public): `/vendor-apply`

## Routes overview

| Area | Route |
|---|---|
| Homepage | `/` |
| Full gallery | `/gallery` |
| Wedding & Events | `/wedding-events` |
| Corporate Events | `/corporate-events` |
| Collections and cart | `/packages`, `/cart` |
| Legacy services URL | `/services` (redirects to collections) |
| Admin login | `/login/admin` → `/admin/dashboard`, `/admin/enquiries`, `/admin/clients`, `/admin/vendors`, `/admin/gallery`, `/admin/payments`, `/admin/tickets`, `/admin/settings` |
| Vendor apply (public wizard) | `/vendor-apply` → `/vendor-apply/under-review` |
| Vendor login | `/login/vendor` → `/vendor/dashboard`, `/vendor/projects/[id]`, `/vendor/portfolio`, `/vendor/payments`, `/vendor/profile` |
| Client login | `/login/client` → `/client/dashboard` |

## How the core flows work

**Vendor onboarding:** anyone can apply at `/vendor-apply` (multi-step, progress bar, uploads go
straight to Cloudinary). New applications show up under **Admin → Vendors → New Applications**
with a notification badge in the sidebar. Approve → vendor gets a login email with credentials.
Reject → vendor moves to **Rejected / Waitlist**, reachable from the Vendors page, and can be
reconsidered any time.

**Client creation:** Admin creates a client from **Admin → Clients → Add Client** (or converts an
Enquiry directly). A login is generated automatically and emailed from `pikturefactory@gmail.com`.

**Gallery approval:** vendors upload media against an assigned project; it lands in
**Admin → Gallery Approval** as `pending`. Approving requires picking a category and immediately
makes it live on the public `/gallery` page and homepage. The uploading vendor's ID is attached in
the background and is never exposed publicly — only inside the Admin panel.

**Lead capture popup:** on the public gallery, opening any image and waiting ~3 seconds surfaces a
"Get a free quote" form. Submissions are stored as **Leads** with the image preview and the
vendor's code attached, for admin follow-up (currently viewable via `/api/leads` — wire into a UI
tab any time).

**Auth:** three fully separate login routes/collections (Admin, Vendor, Client), JWTs in an
httpOnly cookie, and `middleware.js` gates `/admin`, `/vendor`, and `/client` by role.

## Project structure

```
app/            Next.js App Router — pages + /api route handlers
components/     Reusable UI (admin, vendor, home, gallery, ui/)
lib/            mongodb.js, cloudinary.js, auth.js, mailer.js, codes.js, servicesData.js
models/         Mongoose schemas (Admin, Vendor, Client, Enquiry, Project, GalleryItem, Ticket, Lead)
scripts/        seedAdmin.js
middleware.js   Role-based route protection (Edge runtime, via `jose`)
```

## Notes for going to production

- **Cloudinary uploads:** media uploads are signed by `/api/cloudinary/signature`, then sent
  directly from the browser to Cloudinary. This means the media never enters a Vercel function.
  The helper uses Cloudinary's chunked upload protocol for files over 100 MB (20 MB chunks),
  with vendor submission videos capped at 200 MB. Keep
  `CLOUDINARY_API_SECRET` server-only; it must never have a `NEXT_PUBLIC_` prefix.

- Replace the demo image URLs (Unsplash / pravatar) in `lib/servicesData.js` and testimonial
  avatars with real assets once available.
- Add rate limiting / captcha to the public `/api/enquiries`, `/api/leads`, and `/api/vendors/apply`
  routes before launch.
- Verify client event access and private gallery delivery with a real test account.


## 6. Google Drive private delivery workspace

Pikture Factory can use the client's `pikturefactory@gmail.com` Google Drive as the private storage layer while
keeping Google Drive completely hidden from the client-facing gallery.

### Google Cloud setup

1. In Google Cloud Console, create/select a project and enable the **Google Drive API**.
2. Create an **OAuth 2.0 Client ID** with application type **Web application**.
3. Add this exact redirect URI:
   `https://YOUR-DOMAIN/api/admin/google-drive/callback`
   (for local development: `http://localhost:3000/api/admin/google-drive/callback`).
4. Add `GOOGLE_DRIVE_CLIENT_ID` and `GOOGLE_DRIVE_CLIENT_SECRET` to the server environment. Optionally set
   `GOOGLE_DRIVE_REDIRECT_URI` if the callback URL is different from the default.
5. Log into the Admin panel → **Settings** → **Connect Google Drive**, and authorize the
   `pikturefactory@gmail.com` account. The refresh token is stored server-side in MongoDB; it is never exposed
   to vendors or clients.

### Delivery flow

- When a vendor marks a shoot **Completed**, the app automatically creates a private event folder named like
  `30 Dec 2026_VN-266_Bride & Groom`, with **RAW** and **EDITED** subfolders.
- The vendor sees two upload buttons in the project panel and receives the same links by email.
- Vendors can upload full-resolution RAW/edited files directly into Drive; the Cloudinary portfolio limits do not
  apply to these Drive folders.
- Admin → **Media Library** → choose an event → **Sync Drive** imports the files into the app's private media
  index without copying the files out of Drive.
- Admin selects individual files for client delivery and can rename their album/folder label (e.g. `Haldi`,
  `Wedding`, `Reception`).
- Clients see only the curated files in their private event gallery. They can select favourites and download
  them from the client panel; the download is streamed through the authenticated app and logged for Admin.
- Admin can see client download activity from the bell notification / **Media Library**.

### Upload size limits

The vendor portfolio/project Cloudinary uploader enforces **10MB maximum per image** and **200MB maximum per
video** and shows a clear `File size too large` message before an oversized file is uploaded. The Drive
workspace is intentionally unlimited by the app so the client can use their available Google Drive storage.

### Existing data

The existing `GalleryItem` / Cloudinary public-gallery workflow remains intact. The new Drive delivery workflow
uses separate `ProjectMedia`, `MediaDownload`, and `DriveIntegration` collections plus additional optional
`Project.drive` fields, so existing projects, vendor portfolios, enquiries, payments, clients, and gallery items
are preserved.

## Portal UI refresh

The vendor, admin and client workspaces now use a more structured professional dashboard system with grouped/collapsible navigation, larger typography, clearer hierarchy, premium cards, quick actions and dedicated Data & Insights views. The vendor and admin navigation also expose a dedicated Projects workspace, while Payments is presented as Finance in the interface.

Vendors can open **How it works** from the sidebar, choose a preferred onboarding date/time and send an onboarding request. The request is stored and the configured admin email is notified; the UI confirms that the team will contact the vendor within 6–8 hours.

The homepage has intentionally been left unchanged.

## Final portal polish (September 2026)
- Desktop admin/vendor sidebars are fixed to the viewport; only their navigation region can scroll when needed.
- Admin has no floating Need Help widget; vendor support remains available and WhatsApp messages include the vendor ID.
- Admin “Search workspace” is functional with clients, vendors, projects and enquiries.
- New clients and newly approved vendors receive sequential CL-001 / VN-001-style codes (existing codes are preserved).
- Gallery image quote requests are mirrored into Enquiries with the reference image URL and vendor code.
- Public enquiry, gallery quote, vendor application and client creation forms validate required contact data.
- Homepage hero positioning uses “Managed Visual Production Studio” instead of “Photography & Film Agency”.

## Updated public package store

The customer-facing catalog is maintained in `lib/catalog.js` using the supplied package PDF. The existing admin package CRUD is retained for legacy records, but does not control this new catalog. Wedding and custom-event pricing is enquiry-only where the PDF gives no wedding-specific rate. The PDF's pre-wedding rates take precedence over illustrative rates in the request. Unpriced extras are quoted separately; the subtotal excludes them. Cart selections use a new browser storage key to avoid carrying outdated package prices.

Package enquiries are validated and priced server-side, saved to MongoDB in the existing Enquiry collection, and then redirected to the existing WhatsApp number. Admin → Enquiries displays event type and budget. WhatsApp opens a prefilled message; the customer must still send it. No payment is collected.

For an existing deployment, reuse its private `.env` from the original project or hosting environment. Do not commit secrets. The ZIP intentionally excludes `.env` and `.git`. Run `npm ci`, `npm run build`, then test a package enquiry against a test MongoDB instance before deployment. Existing admin accounts need not be reseeded.

Validation performed: JS/JSX syntax parsing and catalog assertions. Full Next.js build and live MongoDB/WhatsApp integration were not tested because dependencies were unavailable in the offline cache.

## December update
- Admin → Website Packages & Add-ons (`/admin/store`) controls the live catalogue, covers, gallery images, add-on prices and upload categories. Legacy package records remain separate. Existing approved media categories remain visible until reassigned or renamed. All approved gallery media is public; images precede videos. Placeholder Unsplash photos should be replaced with client-owned work.
- Admin → Projects → open assigned project → Vendor upload folders → Create / connect workspace. Create subfolders under RAW or EDITED; vendor uploads directly in Google Drive using their registered Google account. Root access is inherited. Existing Drive workspaces are reused; if an old workspace is inaccessible, reconnect the original account and verify its permissions before changing stored IDs.
- Google Cloud: enable Drive API, configure OAuth consent and web application credentials, register the exact `GOOGLE_DRIVE_REDIRECT_URI` (normally `https://YOUR-DOMAIN/api/admin/google-drive/callback`), set `GOOGLE_DRIVE_ACCOUNT_EMAIL` to the intended owner and reconnect under Admin Settings. OAuth testing-mode refresh tokens may expire. No live credentials were available for verification.
- Password reset: configure `NEXT_PUBLIC_APP_URL` to the actual HTTPS site, `EMAIL_USER` and `EMAIL_PASS` (Gmail app password), or optional SMTP settings from `.env.example`. Reset links are single-use, expire after 30 minutes and do not change the old password until redeemed. Requests for the same registered account are throttled to one per minute. Test each role on staging; configure deployment-level rate limiting for public reset requests.
- Vendor removal is intentionally restricted to unassigned vendors to retain project history. Removed vendor gallery records are hidden; cloud files are not erased.
- Run `npm ci`, `npm run build`, `npm run dev` after restoring your private environment. Static JS/JSX syntax checked; dependency installation could not be completed offline, and live SMTP, OAuth, Cloudinary and database testing remain required.

## December admin usability and integration diagnostics

- Admin → Website Packages & Add-ons: searchable package list, separate tabs, cover/gallery previews, explicit save controls.
- Admin → Projects → select project: load/create workspace, confirm vendor access, then create subfolders. Existing folder IDs are retained; missing folders are not automatically replaced, to avoid splitting delivery files.
- Admin → Settings: Drive status now verifies a fresh Google token and the Drive API. If authorization expired, reconnect the original storage account. Google Cloud OAuth external apps in Testing can issue seven-day refresh tokens; review publishing status and applicable verification requirements. Confirm Drive API is enabled and the exact redirect URI matches the deployment.
- Email delivery: click Test email connection to check SMTP authentication and reset URL. This is an SMTP verification, not a test message or proof of inbox delivery. Set NEXT_PUBLIC_APP_URL to the actual public HTTPS origin. For Gmail enable two-step verification and use an app password; regenerate it if revoked. For custom SMTP match port/TLS settings; port 465 uses implicit TLS, port 587 typically uses STARTTLS. Check hosting restrictions on outbound SMTP.
- Folder errors now identify expired authorization, permission failures, inaccessible folders and project lookup failures. If a folder is missing, restore it or reconnect its original owner; do not delete stored IDs without checking existing files.
- Production verification still requires real OAuth/SMTP/database credentials and a dependency install/build.

### Creating a private Drive workspace
Admin → Projects → Project details → Vendor upload workspace: Create workspace works without an assigned vendor. This explicitly creates the private project folder and RAW/EDITED subfolders via POST. Assign a vendor, then load the workspace and click Confirm vendor access to grant editor rights. If Drive authorization fails, reconnect the same Google account in Admin Settings. Folder listing no longer creates a workspace implicitly.

## Gallery collections, dashboard tour and password reset diagnostics (December follow-up)

- Public Gallery uses seven broad collections (Wedding, Family & Events, Corporate & Brands, Automotive, Creative & Lifestyle, Films & Aerial, More Work). Detailed vendor categories are unchanged, including custom admin categories; unfamiliar names go to More Work. Photos precede videos. Collection queries filter approved items on the server before the existing 200-item result limit. The grouping rules are in `lib/galleryCollections.js`.
- Client and vendor dashboards show an illustrated, animated tour once per account (including existing accounts on their first dashboard visit after this deployment). First open records `dashboardTourSeenAt` on the account through an authenticated API, with localStorage as a browser fallback. Skip, finish, Escape and replay are supported. The sidebar Start tour button remains available on demand. The revised spotlight tour dims and disables the actual dashboard, opens navigation groups and the mobile sidebar, highlights one live navigation row, and animates a simulated pointer click. The adjacent dialog shows fictional sample data and advances with OK, got it. Gallery and upload steps highlight their parent navigation entries because they are nested project screens. Reduced-motion settings disable animations; existing completion status is retained. The actual copy is in `lib/dashboardTour.js` and `DASHBOARD-TOUR-SCRIPT.md`.
- Email configuration is now explicit: **leave SMTP_HOST blank for Gmail mode**, set EMAIL_USER and EMAIL_PASS (app password, spaces stripped). Stale SMTP_USER/PASS are ignored in Gmail mode. For explicit SMTP mode set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS; do not mix modes. Port 465 uses SMTP_SECURE=true, 587 uses false/STARTTLS. Set APP_URL (server-only optional override) or NEXT_PUBLIC_APP_URL to the public HTTPS origin in production. Update the correct deployment environment (e.g. Vercel Production), then redeploy; local .env changes do not update hosting variables. For local development restart Next.js after edits. A new app password must belong to the sender account. Do not expose credentials to browser variables.
- Admin → Settings → Email delivery: Test email connection checks SMTP authentication; Send test email sends a real message to the configured sender, reports SMTP acceptance, and independently checks reset URL. It also displays the active credential source, sender, host and port, but never the password. Check inbox/spam. Admin-triggered client/vendor reset returns specific failure or cooldown. Public reset messages intentionally do not reveal account existence or SMTP outcomes; inspect the server logs (safe error code) or admin diagnostics. Reset emails remain token-based and single-use, 30-minute expiry. Confirm eligible account and one-minute cooldown; test with registered client and approved vendor. Apply production rate limiting to public reset endpoints. SMTP acceptance does not guarantee inbox delivery.
- Verification: run `node scripts/check-gallery-tour-mail.mjs` for pure logic checks; run `npm ci` and `npm run build` locally. Browser, real mail delivery, MongoDB and production build need verification with installed dependencies and actual environment. Existing Drive workspace code is preserved.

## Spotlight tour and reset-form follow-up

- Clients and vendors can set passwords of eight or more characters in reset links; the existing administrator minimum of ten is unchanged. Both password fields have independent show/hide controls. The server and browser share the same validation policy (maximum 72 UTF-8 bytes).
- The public gallery collection bar stays on a single row; narrow viewports support horizontal scrolling with hidden scrollbars. Gallery categories and media ordering are unchanged.
- Tour previews use fictional data and do not navigate, submit requests, update projects, open external links or transfer files. Start tour replays all steps. Previously dismissed tours do not automatically reappear.
- Run `node scripts/check-spotlight-reset.mjs` to verify the password policy and navigation target mappings.


## Final release: upload policy, account recovery and interior dashboard tours

- New vendor application samples and portfolio/project gallery submissions: JPEG only, 200 KB (204,800 bytes) through 5 MB (5,242,880 bytes), inclusive. Vendors must compress/convert before upload. Videos retain the 200 MB limit. Existing media, avatars, admin package images and full-resolution private Google Drive delivery files are not retroactively restricted.
- Admin → Catalogue studio → Categories → Vendor upload limits: editable default of 24 active categories per vendor and 20 photos per category. These apply across portfolio and project submissions. Deleted submissions do not count; pending, approved and rejected active submissions do. Existing work is retained even if already above a newly set limit. Application samples are capped at 3 (matching the original application guidance). The server verifies Cloudinary metadata before accepting newly submitted assets; the configured Cloudinary API must permit resource lookup.
- New vendor applications require both terms/privacy consent and a separate copyright acknowledgement. The server records acceptance date and version. Existing vendor accounts are not forced to re-register.
- Admin Settings and both account profiles have an authenticated Email reset link control that reports actual errors. Admin-triggered reset links are bound to the selected account; public recovery remains deliberately generic. Client/vendor minimum is 8 characters, admin minimum is 10. A secure single-use reset link expires after 30 minutes.
- Guided tours navigate to real dashboard tabs and interior controls, 21 client steps and 33 vendor steps. Sample animations are generated in React/CSS, not recorded video files. If a project or stage-specific control is not available, the tour displays a sample instead. No actions change real records, upload files, or send messages. Existing completion flags are preserved; users can replay from Start tour.

### Pre-deployment checklist (existing project)

1. Keep the current deployment, MongoDB and private environment configuration. Do not run the admin seed again on an existing database.
2. Set `APP_URL` (or `NEXT_PUBLIC_APP_URL`) to the actual public HTTPS origin. A Vercel production hostname is a fallback only when neither variable is set. In Gmail mode leave `SMTP_HOST` blank and set `EMAIL_USER`/`EMAIL_PASS` in the deployed environment. If using a custom SMTP host, configure `SMTP_USER`, `SMTP_PASS`, `SMTP_PORT` and TLS instead. Redeploy after changing variables.
3. Run `npm ci`, `npm run build`, and the checks below. Do not overwrite existing `.env` or upload it to Git.
4. Open Admin → Settings → Test email connection, then Send test email. Try Email reset link for the admin and one approved vendor/client test account, open the link from the mailbox, change the password, and log in again. If SMTP fails, inspect the specific diagnostic error before launch. This release cannot verify live mail delivery without credentials.
5. Set the desired upload quota in Catalogue studio → Categories. Test a 200 KB JPEG and a 5 MB JPEG, then try a too-small, oversized, and PNG file. Confirm a valid new upload is visible in Admin approval. Verify the signup acknowledgement is mandatory and that Drive still accepts full-resolution deliverables.
6. Replay the tours with one account that has an assigned project and one empty account; test mobile layouts, Skip, Back, and Finish. Check gallery RAW/edited stages and Google Drive permissions. Test a new vendor application and the checkout/enquiry flow before promoting the deployment.

Local checks: `node scripts/check-final-policy.mjs`, `node scripts/check-gallery-tour-mail.mjs`, `node scripts/check-spotlight-reset.mjs`. Full build and live integrations must be verified in your environment.
