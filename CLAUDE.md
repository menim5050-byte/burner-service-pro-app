# CLAUDE.md – Burner Service Pro

> **This is the PUBLIC code repository.** It is generated from the private repository with `scripts/export_public.sh`. Make changes in the private repository and export again; never add `content/`, seeds or `src/private/` here (manual PDFs and panel screenshots are public: Meni decided so).

Field assistant in Hebrew for operators and technicians of steam-boiler burner controllers. Pilot: one boiler, one controller (LAMTEC ETAMATIC OEM family, exact variant pending). Owner and professional authority: Meni.
The product spec is `BURNER_SERVICE_PRO_SPEC.md`. Gate documents live in `docs/` (Gate 1: `GATE1_SCOPE.md`).

## Working rules

1. Four gates: Spec → Logic → Data → UI. **Standing approval (Meni, 7.12.2026):** move gate to gate without stopping, as in `uv-rz104`. Still ask Meni before: marking any content `verified` (batch the list), anything that costs money, and anything that cannot be undone.
2. One change at a time for logic and DB work. Show the plan first, run a check after, and report what changed, how it was checked, and what is still open.
3. Simplicity first: the main user is a field technician facing a fault. Home screen = "יש תקלה", "איך מבינים את הצג", one search bar. At most 3 taps from unit selection to a code card.
4. If an engineering fact is missing, do not guess. Say what is missing.
5. Same style and structure as `uv-rz104`, but audit before reusing any of its code.

## Content and safety rules

- Every fact is one of: proven in the manual (document + section + printed page + PDF page), field-reported, or pending verification. Only Meni sets `verified`.
- Keep the raw code exactly as shown on the display (`H009` stays `H009`: keep the prefix and leading zeros). A normalised reading is only a suggestion the user confirms.
- Source applicability to the equipment (manufacturer → family → variant → firmware/configuration) is checked separately from event attribution (which unit, when, current fault or history entry).
- A code card is `matched` only when an approved record applies to the selected unit. Otherwise: `needs_input`, `ambiguous`, `not_found`, `needs_review` or `refer_to_authorized_service`.
- Flame seen by eye and flame signal confirmed by the controller are separate fields. Operating hours are a counter [h], never a date.
- Never suggest resetting, bridging, changing safety times or any parameter, or returning the boiler to service. Such requests get a referral to site procedure and an authorized technician, plus an option to document.
- The app never connects to or sends commands to equipment (no PLC, Modbus or bus interface).
- **Book sync gate (Meni, 7.12.2026):** every Hebrew text is a faithful translation of the book text stored next to it, with its book page, and every picture shown with an item or a guide step shows exactly what the book shows for that topic: it is on the item's own book page, or its topic (listed in `IMAGE_TOPICS`, taken from the book page the picture is on) is named in the item or step. A picture with no such link is removed, not kept "for illustration". Model fit: content must match the installed model (e.g. RWF55.50A9 has no Profibus). Checked by `npm run check:book` (`tests/private/book-sync.test.ts`); `scripts/export_public.sh` refuses to publish if it fails. After loading content to Supabase, run `supabase/tests/sync_md5.sql` on the local seeded DB and on the live project: every line must match. A faithful book translation that passes the gate counts as verified (Meni: checking is Claude's job, not his).
- A note that is not from the manual is labelled "נוהל אתר (לא מהספר)". Gaps are written as "חסר בספר: …".

## Repository rules

- Two repositories (Meni, 7.12.2026). **This private repository** holds everything, including the manufacturer manuals (`sources/`), extracted content (`content/`), seeds, approval lists and the demo/tests that need them (`src/private/`, `tests/private/`). **The public code repository** gets only the output of `scripts/export_public.sh` and is what GitHub Pages builds. Never push manuals, `content/`, seeds or `src/private/` to the public repository. Never make this repository public.
- Exception (Meni, 7.12.2026: "אתה יכול לשים הכל באתר", the manufacturers publish their books): the panel screenshots (`public/hmi-images/`) and the two manual PDFs (copied to `public/manuals/` by the export) are public and ship with the site, with "פתח בספר" links to the exact PDF page. Extracted content and the field log stay in Supabase behind the shared password.
- Code outside `src/private/` must not import from `content/` or `src/private/` (the public build must pass without them).
- Never commit site photos or video, `.env`, or any key.
- At runtime, content is served from Supabase.
- Demo data is clearly marked as demo on every screen where it appears.

## Tech

- React + TypeScript + Vite + Tailwind CSS. Installable PWA (public/manifest.webmanifest, public/sw.js: caches only this site's own files, page network-first; server data stays in the per-user offline copy). Supabase with RLS on every table.
- Access (Meni, 7.12.2026): field users enter with ONE shared password, checked by Supabase Auth on the server (shared account `field.technician@example.com`, member of the pilot site as viewer_documenter). The password is never in the code. Customers (Meni, 8.12.2026): each customer has a user name + password, locked to one device (public.customers, claim_device, access_ok inside the RLS helpers); the owner manages them on the ספרות screen (admin_* functions). The old shared account is a customer with an empty user name and no device lock. The owner enters through "כניסת מנהל" (e-mail + password). Still no open-link entry and no password in the bundle. Customers by e-mail (Meni, 24.12.2026): the owner adds name + e-mail and sends a personal link (#join=), no time limit; the same device lock, block and remove apply, but they are NOT asked for the super password (Meni, 24.12.2026; user-name customers still are). No mail is sent by the server: the sign-in address is made from a hash of the e-mail (admin_add_email_customer).
- Hebrew RTL UI. Wrap codes, units and English terms in LTR.
- Theme: Dark Industrial – bg #0F172A, cards #1E293B, accent #3B82F6; red for warnings only.
- Bash only (no PowerShell).
- Before finishing: `npx tsc -b` with no errors and `npm run build` passes; check mobile (390px) and desktop.

## Platform decision: web app or Android APK (Meni, 22.12.2026)

**This project:** Stays a web app (PWA). Customers may use iPhones, a fix must reach every customer at once, and the device lock already works. Changes are made in this private repository; the public repository only receives the export.

**Rule for all of Meni's apps:** build a native Android APK only if the app must do something a browser cannot: (1) work in the background or with the screen off, (2) use calls, contacts or SMS, or control other apps, (3) keep the camera or microphone running all the time. Otherwise it is a web app (PWA). To reach Google Play, wrap the existing PWA (Bubblewrap / Trusted Web Activity) instead of rewriting it.

**Reminder (mandatory):** if Meni asks to change this decision (web to APK or APK to web), or sounds unsure about it, change nothing yet. First remind him, in short Hebrew, of the recorded decision and of the pros and cons below, then ask him to confirm. Only an explicit confirmation from Meni changes the decision, and this section is then updated with the date.

- **Web app (PWA):** + works on every phone (iPhone too) and on the PC; + a fix reaches all users at once, with no reinstall; + one code base; + can still go to Google Play by wrapping. − no background work or screen-off listening; − no access to calls, contacts or SMS; − camera and microphone only while the app is open.
- **Native APK:** + background work, calls, contacts, continuous camera or microphone. − a full rewrite in Kotlin; − every fix needs a new build and install; − Android only; − Google developer verification for installs outside the store (global from 2027); − Google Play: a new personal developer account needs a closed test with 12 testers for 14 days (this applies to a wrapped web app too).

## כללי GitHub, אבטחה ו-CI (מני, 22.12.2026)

1. **סנכרון לפני עבודה:** לפני תחילת עבודה או דחיפת שינויים ל-GitHub, בצע `git pull` כדי למשוך עדכונים מ-GitHub (כולל `.gitignore` ו-`.github/workflows/`) ולמנוע התנגשויות. אם יש שינויים מקומיים פתוחים שעלולים להידרס, דווח למני לפני המשיכה.
2. **שמירה על הגנות אבטחה ו-CI:** לעולם אל תמחק או תחליש חוקי חסימת סודות ב-`.gitignore` (`.env`, `.env.*`, `*.key`, `*.pem`, `secrets.properties`, `google-services.json`, `*credentials*.json`, `secrets/`) ואל תשבית או תסיר קובצי GitHub Actions ב-`.github/workflows/`.
3. **בדיקה לפני דחיפה:** לפני כל `git push`, הרץ את הבדיקות וה-Build של הפרויקט וודא שהם עוברים (GitHub Actions מריץ אותם אוטומטית על כל push/PR).
4. **פרויקטים ותיקיות חדשות:** בכל יצירת פרויקט או מאגר חדש (למשל Financial planning או כל תיקייה חדשה), הוסף כבר מהקומיט הראשון `.gitignore` מחוזק להגנה על סודות ומפתחות וכן `.github/workflows/build.yml` לבדיקת Build וטסטים.
