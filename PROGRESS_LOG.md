# PROGRESS_LOG

## 2026-12-07 – שער 2: מנוע ההחלטה (logic-0.1)
- **מה נבנה:** `src/engine/*` (טיפוסים, ניתוח קוד, כללים R1–R5, סיכום), `src/demo/demoCatalog.ts`, `tests/engine.test.ts`.
- **החלטות:** שער 1 ו־CLAUDE.md אושרו (מני, 7.12). שער 2 אושר על הנייר (מני, 7.12). ב־needs_review לא מוצג הסבר עברי שלא אומת (לפי ההמלצה, אושר במסגרת אישור השער). קושחה היא תמיד תנאי תחולה מפורש (רשימה או `all_confirmed`), לפי כלל 3 בשער 1.
- **נבדק:** `tsc --noEmit` נקי, 23/23 בדיקות עוברות. בדיקת מוטציה: אם הניתוח מוחק אפסים מובילים, 8+ בדיקות נכשלות. אם זיהוי בקשת פעולה מושבת, T11 ו־DEMO-IGN-01 שלב ב נכשלים.
- **פתוח:** תבנית הקוד H+3 ספרות היא הנחה עד שתגיע רשימת הקודים הרשמית. רשימות המילים ב־`phrases.ts` הן טיוטה, ומני ישלים אותן. אין עדיין מאגר GitHub.
- **תלויות:** אין. המנוע טהור (בלי רשת, DB, שעון או AI).

## 2026-12-07 – אב־טיפוס לחיץ לטלפון (לפני שער 3, באישור מני)
- **מה נבנה:** Vite + React + Tailwind v4. מסכים: בית (חיפוש, "יש תקלה", "איך מבינים את הצג"), אשף תקלה (4 שלבים, אפשר לדלג), תוצאה לפי מצב המנוע, סיכום לטכנאי (העתקה ושמירה ביומן), לימוד הצג (פרפרזה עם עמודים מ־S1), יומן, ספרות, בחירת יחידה. קטלוג `src/demo/prototypeCatalog.ts`: H009 במצב partially_verified, H004 דמו מאומת.
- **החלטות:** מני ביקש ממשק ידידותי לטלפון "כמו Lovable" ואישר אב־טיפוס לפני שער 3 (7.12). אין Supabase. היומן נשמר רק ב־localStorage.
- **נבדק:** tsc נקי, 23/23 בדיקות, build עובר. צילומי מסך ב־390px ובמחשב: אין גלילה אופקית ואין שגיאות JS (רק 404 של favicon).
- **פתוח:** favicon. שער 3 (נתונים, הרשאות, Supabase). השדות בשורת ההיסטוריה ממתינים לאימות מול הצג האמיתי.

## 2026-12-07 – שער 3: נתונים (data-0.1)
- **מה נבנה:** 256 קודי LAMTEC מ־S3 §10.4 (`content/`), סקריפטי חילוץ ו־seed, סכימת Supabase עם RLS, בדיקות RLS, חיבור האב־טיפוס לקטלוג המלא. פירוט: `docs/GATE3_DATA.md`.
- **החלטות:** H009 מאומת (מני, 7.12): הסבר + עמוד בלבד, בלי רשימת הבדיקות של היצרן. תחולה: OEM ו־S OEM (§1.1). קידומת S מתקבלת בניתוח; S לא מוכר מקבל הצעה ל־H.
- **נבדק:** RLS TESTS PASSED (Postgres מקומי), 29/29 vitest, tsc נקי, build, צילומי 390px.
- **פתוח:** פרויקט Supabase חי (דורש אישור עלות), 46 טיוטות עברית לאישור, תיאורים שנחתכו, תווית הבקר.
- **תלויות:** ה־PDF ב־`sources/`, `pdftotext` (poppler) לסקריפט החילוץ.

## 2026-12-07 – אימות 46 הסברים בעברית + שרת חי
- **מה השתנה:** מני אישר ("מאשר", 14:51) את 46 ההסברים. 47 קודים מסומנים `verified` (H009 + 46). 209 קודים בלי הסבר עברי נשארים partially_verified (מוצג טקסט הספר והעמוד בלבד). פרויקט Supabase חי `ewlyjzjebjlvmfkjazzr` עודכן.
- **נבדק:** 30/30 vitest, RLS TESTS PASSED, md5 של טבלת הקודים בשרת זהה ל־seed במאגר.

## 2026-12-07 – שער 4: חיבור לשרת (ui-0.1)
- **מה נבנה:** `src/data/` (client, mappers, api), `src/Live.tsx`, `screens/Login.tsx`. App מקבל `env` (דמו/חי). הזמנות לפי מייל (`site_invites`, `claim_my_invites`). מטמון אופליין. timeout לקריאות. פירוט: `docs/GATE4_UI.md`.
- **החלטות:** כניסה בקוד חד־פעמי למייל. וריאנט שהטכנאי בוחר הוא דיווח לסשן בלבד ולא משנה את היחידה. 10 תיאורים שנחתכו תוקנו בסקריפט (שורת המשך מתחילה באות קטנה).
- **נבדק:** 38/38 vitest, RLS + invites על Postgres מקומי, e2e מול שרת מדומה, md5 של השרת זהה ל־seed.
- **פתוח:** אירוח (Pages פרטי בתשלום), הזמנת מני, תבנית מייל עם `{{ .Token }}`, 209 טיוטות.

## 2026-12-07 – מודול "בקר HMI" (hmi-0.1)
- **מה נבנה:** `content/hmi-unical.json` (30 התראות, 40 שדות, 16 מסכים מ־S2, ספר UNICAL DE 3 8000), `content/hmi-gaps.json`, טבלת `hmi_entries` + RLS, `src/hmi/*`, `screens/Hmi.tsx`, לשונית "בקר HMI" בתפריט.
- **החלטות:** מני ביקש מודול בכותרת "בקר HMI". "Solutions" של הספר לא נשמרים. בשדות כתיבה מוצגת הודעה שהאפליקציה לא ממליצה על ערך. עברית מוצגת רק אחרי אימות.
- **נבדק:** HMI TESTS PASSED, md5 לכל סוג בשרת זהה למקומי.
- **פתוח:** 86 טיוטות לאישור מני; לאמת שהספר מתאים לדוד בפיילוט.

## 2026-12-07 – בדיקה כפולה ותיקונים (hardening-0.1)
- **מה נעשה:** שני סוכני בדיקה (קוד/אבטחה, תוכן/בטיחות). פירוט הממצאים והתיקונים: `docs/REVIEW_2026-12-07.md`.
- **DB:** מיגרציה `20261207030000_hardening.sql`: חבר שהוסר לא חוזר דרך הזמנה ישנה; רק בעלים (`app_owners`) מסמן verified ו־verified_by נקבע בשרת; search_path ריק. הוחלה בשרת.
- **קוד:** מצב משתמש מתאפס בכל כניסה (key=uid), מטמון לפי משתמש ונמחק ביציאה, נפילה למטמון רק בתקלת רשת, באנר גם ליחידות ו־HMI, סינון status בשאילתות, מזהה שמירה קבוע לכל סיכום, תוכן הספרים לא נכנס ל־bundle החי, מילות פעולה נוספות.
- **נבדק:** tsc נקי, 57/57 vitest, RLS/invites/HMI/verified-guard על Postgres מקומי, e2e (כולל שמירה חוזרת ומטמון של משתמש אחר), 390px.
- **פתוח:** מני ב־`app_owners` (אחרי שייכנס פעם ראשונה), 4 פריטים מאושרים לאישור מחדש, 209 + 86 טיוטות, אירוח.

## 2026-12-07 – הכל בעברית + צילומי פאנל + קישור לעמוד בספר
- **מה נעשה:** כל חלון והסבר מוצג בעברית (בקשת מני). תרגום שלא אושר מסומן "תרגום, טרם אושר", והנוסח מהספר מופיע מתחתיו. 209 קודי בקר: explanation_he עודכן בשרת (256 עם עברית, 47 המאושרים לא שונו, הסטטוס נשאר partially_verified). דפי HMI קיבלו תיאור מהספר + תרגום (16 עודכנו בשרת). 37 צילומי מסך מהספר ב־`public/hmi-images/` עם index.json. כפתור "פתח בספר" לעמוד המדויק ב־PDF (S3 / S2). ה־export מעתיק את שני ה־PDF ל־`public/manuals/`.
- **החלטת מני:** הספרים והצילומים מפורסמים ע"י היצרן ויכולים להיות באתר הציבורי.
- **נבדק:** tsc נקי, 57/57 vitest, build, e2e מדומה (כולל סיסמה משותפת, מסך HMI עם תמונה, קישור #page=77), 390px. seed.sql נבנה מחדש ותואם לשרת.
- **פתוח:** אישור מני לתרגומים (כדי לסמן verified), 4 פריטים לאישור מחדש, התאמת ספר UNICAL לדוד הפיילוט. טבלת hmi_images בשרת ריקה ולא בשימוש.

## 2026-12-07 18:00 – הכל מאומת (מני: "כל מה שבספר מאומת")
- 209 קודי batch 2 ו־86 פריטי HMI סומנו verified (מני, 2026-12-07) בשרת, ב־seeds ובקטלוג הדמו. בשרת: 256/256 קודים ו־86/86 HMI verified.
- בדיקות עודכנו (57/57), tsc נקי, build עובר.
- פתוח: 4 פריטים לאישור מחדש (603/614/002/743) נשארו כפי שהם; התאמת ספר UNICAL לדוד הפיילוט (S2 usage_note) לא שונתה.

## 2026-12-07 18:15 – צילום מסך גם בהתראות
- כל התראה ב־HMI מציגה את מסך ההתראות של הפאנל (עמוד מודפס 5), כי בספר אין צילום נפרד לכל התראה. שדות ודפים כבר הציגו את המסך שלהם.
- נבדק: 58/58 vitest, e2e (התראה + דף), 390px.

## 2026-12-07 18:40 – "איך עושים": מדריכים צעד אחר צעד + תמונה נכונה לכל פריט
- **בקשת מני:** אפליקציית עזר שמסבירה לטכנאי צעד אחר צעד, עם תמונה, איך להגדיר, לתפעל ולבדוק (כמו UV). פטור 72 שעות הראה מסך לא נכון.
- **תמונות:** `src/hmi/screens.ts` – שיוך ידני של צילום מסך לכל שדה ולכל התראה, אחרי מעבר על כל צילומי הספר. שדה 72h מציג את דף EXEMPTION 72h; שדות PID את חלון WATER LOAD SETTING (קודם הוצג בטעות PUMP CHOICE). התראות: מסך הנושא ואחריו דף ההתראות.
- **מדריכים:** טבלה חדשה `hmi_guides` (מיגרציה 20261207060000, RLS כמו hmi_entries, guard_verified), תוכן ב־`content/hmi-guides.json`, seed נבנה ב־`scripts/build_hmi_guides_seed.py`. 4 מדריכים: בדיקת 72 שעות (לפי §4.6.1, verified בהחלטת מני "כל מה שבספר מאומת"), מפלס מים, שינוי ערך, בחירת משאבה (partially_verified עד בדיקת מני). לשונית ראשונה "איך עושים" ב־HMI.
- **נבדק:** tsc, 62/62 vitest, RLS מקומי (HMI TESTS PASSED), e2e כולל מדריך מפלס וצילום, 390px. בשרת: 4 מדריכים, md5 של הצעדים זהה למקומי.
- **פתוח:** מדריכים לניקוז תחתון/עליון, פיקוד ידני, שעון התנעה, גיבוי USB, היסטוריית התראות.

## 2026-12-07 18:55 – כל המדריכים + מסך לפי נושא
- מני: "תבדוק הכל, אני אעבור" + "תפעיל סוכן נוסף". 7 מדריכים נוספו (התראות, פיקוד ידני, ניקוז תחתון, ניקוז עליון ומוליכות, שעון, גיבוי USB, תאריך ושעה). כל 11 המדריכים verified בהחלטת מני.
- סוכן בדיקה נפרד עבר על כל הצעדים מול הספר והצילומים; התיקונים הוכנסו (שמות מקשים באיטלקית בצילומים, SCHUSTER במקום UNICAL, דף 6/8 לנקודות עבודה, הפניות עמודים, "חסר בספר" לסתירות 4.6/4.6.1, טווח 1.00 bar, שני ערכים בעצירת משאבה).
- מני: מוליכות הציגה את דף המשאבות. `screens.ts` שונה לשיוך לפי נושא: שדות שורת המצב מציגים את מסך הנושא (מוליכות 5/8 + מגמת מוליכות, לחץ: מגמת לחץ, עומס: מגמת עומס, 72h: דף 72H, נקודת עבודה: 6/8). התמונה בספר לעמוד 27 (מגמת מפלס) היא העתק של מגמת המוליכות ולא בשימוש.
- נבדק: tsc, 62/62 vitest, HMI TESTS PASSED, e2e, md5 שרת = מקומי (11 מדריכים).

## 2026-12-07 19:00 – שרטוט חזית הלוח
- מני ביקש תמונה של המפתח בלוח. בספר יש שרטוט חזית הלוח (עמוד 57, S2-p057-1) עם בורר המפתח TEST SICUREZZE (מס׳ 12). נוסף לצעדים 1, 2 ו־7 של בדיקת 72 שעות, להתראות AL-03/04/19 ולשמות המסכים. פערים שסומנו: נורה אדומה אחת בשרטוט מול "6 נורות" בטקסט; אין בורר שעון בשרטוט.
- נבדק: tsc, 62/62, md5 שרת = מקומי.

## 2026-12-07 – Every book picture shown (Meni: "יש בספר הכל תשתמש בצילומים")
- Built: all 64 pages of book S2 rendered as pictures (public/hmi-images/pages/S2-page-NNN.webp, 110 dpi, 4.7 MB). Every guide step and every HMI item now shows its full book page (with the small key icons) under the screenshot, with arrows to flip through the book and tap to zoom (`BookPage` in src/screens/Hmi.tsx).
- Added the p.56 panel front picture (S2-p056-1: TEST SICUREZZE key, buttons, lights). It is shown together with the numbered drawing p.57 (`SHOW_WITH` in src/hmi/screens.ts) in the 72h guide and in alarms AL-03/04/19.
- Checked: tsc, 62/62 vitest, build, e2e (new check: step 2 of the level guide shows book page 41).
- Open: none from this step.

## 2026-12-07 – Shared password lock + installable app (Meni: "בצע את כל השלבים מאשר")
- Built: migration 20261207070000_shared_login_fixed.sql (trigger on auth.users: the shared field account cannot change its password, e-mail or phone through the sign-in API; changes as `postgres` still apply, so Meni sends a new password and Claude sets it). Test supabase/tests/shared_login_test.sql. NOT yet live: the Supabase apply step waits for Meni's approval in the connector.
- Built: PWA. public/manifest.webmanifest, icons (public/icons), public/sw.js (page network-first, hashed assets cache-first, book pictures/manuals cached on use; no server data). Registered in src/main.tsx for live builds only.
- Checked: all 5 DB test files pass on fresh local DBs; tsc; build; e2e; SW test: app opens offline after one visit, manifest valid.
- Open: apply the migration live; Meni's real save from the phone; controller type plate photo; UNICAL book = pilot boiler.

## 2026-12-07 – Company name in the unit pill (Meni: "שיא הגיא")
- Units are loaded with `sites(name)`; Home shows the site name above the unit tag. Live site renamed from "אתר פיילוט" to "שיא הגיא" (SQL update, reversible). e2e checks the name is shown.

- Pill: "וריאנט לא ידוע" replaced by company phone (sites.phone, migration 20261207080000_site_phone.sql applied live with SQL; phone 0543322888 set on "שיא הגיא"). Variant is still chosen in the unit sheet.
- Home: "בקר להבה · LAMTEC ETAMATIC" above "יש תקלה" (Meni).

## 2026-12-10 – Parameter explanations under fault codes
- Meni: "I want an extra explanation in the app for every code number" (H009 names parameters 774, 775, 788).
- Built: content/lamtec-parameters.json (book text + Hebrew line by line, page, min/max/default) for 774 (p.20), 775 (p.21), 788 (p.107, default 1), 904 (p.44); refs = which book texts name which parameters (18 codes). Table lamtec_parameters + fault_code_checks.param_refs (migration 20261210000000), seed_params.sql (scripts/build_params_seed.py). Card: "מה אומרים הפרמטרים האלה, לפי הספר" under the book checks, one accordion per parameter with page + "פתח בספר"; parameters the book does not describe (777, 789, 713, 714, 19, 2, 12-16, 390-394, 966) are shown as "חסר בספר".
- Checked: independent review agent (book vs translation): PASS; fixes applied (oil = שמן, 904 neutral-value lines). Book-sync test 7, mapper tests, e2e (390px), local DB + RUN_ME on a DB without the change, md5 lines 'params' and 'params-links'.

## 2026-12-14 – Company branding removed (Meni)
- Home: C-HAGAY logo removed (file deleted); the unit pill no longer shows the site (company) name or company phone. It now reads "מדריך לתפעול", the unit tag, and "מאת מני 0528280234". The SCHUSTER (boiler maker) logo stays. The site row in the DB keeps its name and phone, they are simply not shown.

## 2026-12-24 – Customers by name + e-mail with a personal link (Meni: "כן בנה")
- Owner screen: "הוספת לקוח" now takes name + e-mail and gives a personal link (#join=), with WhatsApp / e-mail / copy and a password for manual entry; "קישור חדש" replaces the link and releases the phone. Sign-in accepts e-mail or the old user name.
- E-mail customers are not asked for the super password (Meni).
- Migration 20261224000000_customer_email.sql. **Apply it on the live server before publishing the site**, or adding a customer fails.
- Checked: tsc, vitest, check:book, SQL tests (customers, trials, customer_email) on PGlite, mocked browser test (Edge, 390px), code-doctor review. The browser test has 5 older failing text checks (home screen changed on 14.12), the same on main.
- Open: apply the migration live; publish; check on a real phone, especially opening the link from WhatsApp on iPhone.

## 2026-12-24 – Window for the panel's USB history files (Meni: "צור באפליקציה חלון חיבור USB DATA BACKUP SAVE DATA")
- Home (owner only): "נתוני הפאנל (USB)". Five places like the five SAVE DATA rows; pick files, preview, save, open, download, delete.
- Migration 20261224010000_panel_files.sql. **Apply it on the live server before publishing the site**, or the window shows an error.
- Open: a real sample of each file (columns, units, sampling interval), then graphs and early signs; test with a USB stick on a phone.

## 2026-12-24 – New versions arrive without a new link (Meni)
- The service worker asks the server for the page every time (GitHub Pages lets the browser reuse it for 10 minutes). A bar "יש גרסה חדשה" appears when a version arrives while the app is open, and every screen has "רענון האפליקציה" at the bottom. No reload by itself: typed text would be lost.

## 2026-12-28 – LAMTEC parameters screen (Meni: photos of the technician's PC software, 775 to 801)
- Home: "פרמטרים של בקר הלהבה" (and a "P783" search). 28 parameters from S3 with page, book English and the figure of their topic (public/lamtec-images). 794 and 795 are not in the book and are shown as a gap. No min/max/default = the book has no table row; the screen says so.
- Book contradictions shown as our own note: 787 (value 0), 779 and 780 (p.151 against the p.104 key).
- Checked: independent review agent (2 fixes applied), book-sync tests 7 and 8, mocked browser test at 390px.
- Server: supabase/seed_params.sql must run on the live project (data only, no schema change). The client works without it and lists only the parameters the server has.

## 2026-12-28 – "הצג פרמטר" button and the full parameter list (Meni typed 172 and found no button)
- Button next to the field (Enter works too) opens the exact card. A number that is not there says "חסר בספר", offers numbers one digit away (172: 772) and the fault code with that number.
- 120 parameters: every parameter the LAMTEC book explains or names with an explanation. New figures: p.43, 7-6, 7-8, 9-1, 9-2. Book contradictions shown as our own notes (802, 824, 897, 901/902/917/918, 32-46, 708-712).
- Checked: two rounds of an independent book-review agent (all must-fix items applied), code review, all tests, mocked browser test at 390px.

## 2026-12-28 – Reading aloud (Meni: a button that says everything written on the screen)
- Bottom bar on every screen: "הקראה". The phone's own voice reads the open screen from the top, part by part, marks the part being read, with pause, previous/next part and three speeds. No server, no cost.
- Read: all open Hebrew text, warnings and labels ("לא מהספר"), and the book page as "מקור: ספר LAMTEC, עמוד N" (the name of the book). Not read: closed windows, the book's original English/Italian next to a translation, buttons, picture help lines, the customer list, USB tables.
- src/speech: text.ts (signs a voice cannot say; H009 digit by digit), blocks.ts (text in reading order), Reader.tsx (player). Reading stops when the text is replaced (next step, other screen).
- Checked: tests/speech.test.ts, mocked browser test case 12 with a fake voice. Open: how the real Hebrew voices sound on Meni's Android and on an iPhone; a device without a Hebrew voice gets install steps.

## 2026-12-29 (ו) שני טלפונים לאותו אדם
- מני: שני טלפונים אישיים, האפליקציה צריכה לעבוד בשניהם. בשרת: איפוס סיסמה בטלפון אחד ניתק את השני, ואחריו שלושה ניסיונות כניסה שנכשלו. למנהל אין נעילת מכשיר.
- "יציאה מהחשבון" סוגרת רק את הטלפון הזה (קודם סגרה את כולם, גם כשטלפון שני של לקוח נדחה). החלפת סיסמה עדיין מנתקת את האחרים, וזה כתוב ליד הכפתור.
- טלפון שנותק מהשרת מציג הסבר, והעותק השמור נמחק. כניסה מהירה אחרי יציאה לא נמחקת.
- בדיקות: 733 עברו, ובדפדפן עם שני טלפונים מדומים.

## 2026-12-29 – Burner rise rate: the assistant and the search now find P 729
- Why it was missed: the assistant's catalog held only the LAMTEC fault codes, so on 28.12 it answered that the rise rate is not in the books. The parameters screen matched only the book's exact words.
- The assistant now gets all 120 LAMTEC parameters (`param:<no>`, shown as the same verified card). `ensureParams` (server) adds the P 729 card to every question about how fast the burner rises, opens or drops, whatever the model picked.
- `src/engine/param-search.ts`: everyday words, a number inside a sentence, field subjects. Shared by the screen and the server.
- Safety: a "refer" answer never carries a parameter; switching off the leak test, a fault or flame monitoring is refused before the AI.
- P 729 card: our own labelled note on Pb1 (RWF55) against P 729 (LAMTEC). Every parameter card says where the book says it is reached (p. 16).
- Checked: separate book check, two code reviews, dry run of 16 free questions with a stand-in model, all tests, mocked browser test at 390px.
- Open: the book's restart counts per code (p. 76 on) are not in the assistant's catalog.

## 2026-12-29 (ב) – השלמות מהבדיקה החיצונית: קלט מעורב, מקרי שטח, שני בקרים (logic-0.2)
- **מה נבנה:** `src/engine/query.ts` מחליט על כל מספר לפי המילים שלידו: קוד, פרמטר, מדידה או מספר דוד. חיפוש הבית מנתב לקוד, לפרמטרים או לעוזר. העוזר מקבל גם את `checks_he` של מקרי השטח. שאלת קצב עלייה מביאה את P 729 ואת Pb1. H2 ו־P1 הם רק קריאה אפשרית שצריך לאשר. בקשת פעולה עם מספר ממשיכה להפניה (R1).
- **נבדק:** 439 בדיקות, שער הספר, דפדפן מדומה ב־390px וב־1280px, שלוש סקירות נפרדות. קישור הספר של P 729 נפתח ב־PDF עמוד 25.
- **פתוח:** תשובה של המודל החי לא נבדקה (דורשת משתמש מחובר). מספר ההתנעות החוזרות לכל קוד (עמ' 76 ואילך) לא בקטלוג של העוזר. ל־P 793 חסר המשפט מעמוד 59 על שיפוע ליניארי.

## 2026-12-29 (ג) – תיקון בטיחות: בקשה לשנות פרמטר מגן בכל ניסוח
- **מה היה:** "לשנות P780" ו־"שנה P780 ל-5" פתחו את כרטיס הפרמטר במקום ההפניה, כי רק "לשנות פרמטר" הוכר. "300 מיליבר" נקרא כ־H300.
- **מה תוקן:** `changesProtective` ב־`param-search.ts` מזהה פועל שינוי ליד פרמטר מגן (425, 728, 765, 772 עד 789, 836) בכל סדר, ומפנה (R1) גם בחיפוש וגם בשרת לפני המודל. קריאה ("מה עושה פרמטר 780") ודיווח על העבר ("העלינו את P780") נשארים פתוחים. מיליבר ו־ppm הם מדידות.
- **נבדק:** סקירת מפגש, סקירת קוד, בדיקות קבועות לכל ניסוח שנמצא.
- **המשך (סקירת Codex):** דיווח על שינוי שכבר נעשה ("אחרי שינוי P780 הופיע H009", "H009 אחרי הגדלת זמן הבטיחות") פותח את קוד התקלה ולא הפניה. קוד צמוד לאותיות (ERR603, F603) מזוהה.

## 2026-12-29 (ד) – בדיקת כל חלקי המענה לטכנאי (בקשת מני: "אין מקום לטעויות")
- **תוכן חדש, חי ב־Supabase (md5 זהה ל־seed, 18 שורות):** פתיחה "מה זה ולמה" בכל המדריכים, מדריך RWF-G-TSS (מני אישר בכרטיס, 29.12.2026), פרקי ההפעלה של LAMTEC (`supabase/seed_lamtec_operating.sql`).
- **הודעות חירום קבועות** (`cautionsFor` ב־`src/ai/core.ts`): ריח או דליפת גז, אין מים בזכוכית, הצתה שנכשלה. הטקסט שלנו, לא מהספר, ומוצג גם בלי קליטה.
- **מסנני בטיחות:** פקודה בלי "את" ("שנה פרמטר P 729"), ניתוק חיישן, גשר זמני, המשך עבודה עם תקלה ו"נסה שוב" נחסמים בכל סוגי הטקסט: הערה, הסבר, הערכה, קריאת תמונה ותשובה מהרשת. הבדיקה מכסה צורות יחיד, רבים ועתיד, ונשענת על רשימת מילים: היא שכבה שנייה אחרי ההנחיה למודל ולא הוכחה שכל ניסוח ייתפס. אזהרות ("לא לנתק") וממצא של גשר בתמונה נשארים. בקשת גישור מופנית גם כשהשאלה מתחילה בממצא.
- **קוד מתוקן מהקלדה** (HO09): מוצגת בקשה לאמת מול הצג לפני הכרטיס.
- **שרת:** היומן והחזרת השאלה נכתבים רק מהשרת (מיגרציות 20261229010000, 20261229020000, שתיהן חיות). קובץ השרת עובר `tsc` ורץ בבדיקות עם מודל מדומה.
- **פתוח:** עדיין לא נראתה תשובה חיה של הגרסה החדשה (צריך משתמש מחובר). BT300 ומספר ההתנעות החוזרות לכל קוד לא בקטלוג. לקוחות באותו אתר רואים זה את יומן האירועים של זה (החלטה של מני).

## 2026-12-29 (ה) – סגירת הפטורים במסנן הבטיחות
- **מה היה:** אחרי הפרסום מצא סוקר אוטומטי חמישה ניסוחים שעברו בגלל פטורים שהוספנו (למשל "בדיקת דליפת גז חיובית" בלי אזהרת גז).
- **מה תוקן:** כל פטור הוא משפט שלם מרשימה סגורה (`NOT_GAS`, `NOT_WATER`, `NAVIGATE`, `REMOVE_BRIDGE`, `SEEN_BRIDGE`). בכל ספק מוצגת אזהרה או סירוב. ליד גישור שנמצא בתמונה לא מוצג שום טקסט שמתיר להשאיר אותו.
- **נבדק:** 726 בדיקות, השוואה לשתי הגרסאות הקודמות, השאלות והתשובות השמורות ללא שינוי, שתי סקירות נפרדות.
- **כלל להמשך:** פטור ממסנן בטיחות לא מכיל "כל מילה", ומחכים לסקירת הבוט לפני מיזוג.
