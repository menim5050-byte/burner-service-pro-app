# Burner Service Pro

עוזר שטח בעברית לטכנאים ולמפעילים של בקרי מבער בדודי קיטור, כולל מודול "בקר HMI" של לוח הדוד. האפליקציה לא מחוברת לציוד: מקלידים קוד מהצג, מקבלים הסבר עם מקור ועמוד, מתעדים ומפיקים סיכום לטכנאי. אין באפליקציה המלצה על איפוס, גישור או שינוי פרמטר.

- **שני מאגרים:** המאגר הציבורי `burner-service-pro-app` מכיל קוד בלבד ונבנה ל־GitHub Pages. ספרי היצרן, התוכן שחולץ מהם, ה־seeds והדמו נמצאים במאגר פרטי, והתוכן מוגש בזמן ריצה מ־Supabase אחרי כניסה וחברות באתר (RLS).
- **כללי עבודה:** `CLAUDE.md`. **אפיון:** `BURNER_SERVICE_PRO_SPEC.md`. **מסמכי שערים:** `docs/`. **יומן:** `PROGRESS_LOG.md`.

## הרצה

```bash
npm install
npx tsc -b
npx vitest run
VITE_SUPABASE_URL=... VITE_SUPABASE_PUBLISHABLE_KEY=... npm run build
```

## מבנה

- `src/engine/` – מנוע ההחלטה (ניתוח קוד, בקשות פעולה, כללים, סיכום).
- `src/data/` – Supabase: כניסה בקוד למייל, טעינה, מטמון לא־מקוון לפי משתמש, יומן.
- `src/hmi/` – לוגיקת מודול HMI. `src/screens/` – המסכים.
- `supabase/migrations/` – סכימה ו־RLS. `supabase/tests/` – בדיקות הרשאות.
- `src/private/`, `tests/private/` – רק במאגר הפרטי (דמו ובדיקות שתלויים בתוכן).
