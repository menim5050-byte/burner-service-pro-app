import type { SourceRef } from '../engine/types';
import { Accordion, Card, Ltr, SourceChip, Tag, TopBar } from '../ui/parts';

// Hebrew paraphrase with page pointers to S1 (LAMTEC DLT2015-22-aEN-007). No manual text is copied.
// Checked against the book pages 6, 8, 10, 15, 16, 17 (PDF +1) on 29.12.2026.
const S1 = 'S1 LAMTEC DLT2015-22-aEN-007';
const src = (section: string, printedPage: number): SourceRef => ({ documentId: S1, section, printedPage, pdfPage: printedPage + 1, kind: 'general_context' });

const MODES: [string, string][] = [
  ['BE', 'מוכן (יש אות דרישה במגע 58)'], ['VO', 'שטיפה לפני הצתה'], ['ZÜ', 'מיקום הצתה / הצתה'], ['GL', 'הספק בסיס'],
  ['NA', 'שטיפה אחרי כיבוי'], ['AU', 'מבער כבוי (אין אות דרישה)'], ['ST', 'תקלה'], ['HA', 'מצב ידני'], ['LE', 'הספק חיצוני (וסת ההספק מנותק בכניסה דיגיטלית)'],
  ['EL', 'כיוון'], ['EV', 'כיוון, בזמן שטיפה'], ['EZ', 'כיוון, במיקום הצתה'], ['EG', 'כיוון, בהספק בסיס'], ['ES', 'כיוון, בזמן ויסות'], ['SL', 'מחיקת זיכרון'],
];

export function Learn({ onBack }: { onBack: () => void }) {
  return (
    <div className="enter">
      <TopBar title="איך מבינים את הצג" onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        <div className="flex gap-2 flex-wrap"><Tag tone="ok">מהספר</Tag></div>

        <Card className="space-y-3">
          <h2 className="font-extrabold text-lg">שורת תקלה בהיסטוריה</h2>
          <div dir="ltr" className="text-center font-mono text-2xl font-bold bg-bg/60 rounded-lg py-3 tracking-widest">1 147 1 00 487</div>
          <p>לפי הספר, השורה כוללת: סוג התקלה, ההספק הפנימי, סט העקומות ושעות העבודה. אחרי כמה שניות בלי לחיצה מופיע ליד הקוד טקסט גולל שמתאר את התקלה. הקוד מופיע בתבנית כמו <Ltr>H004</Ltr>.</p>
          <p className="text-sm text-mute">המספרים הם הדוגמה מהספר. משמאל לימין: סוג התקלה (<Ltr>1</Ltr>), הספק פנימי (<Ltr>147</Ltr>), סט עקומות (<Ltr>1</Ltr>), שעות עבודה (<Ltr>00 487</Ltr>).</p>
          <SourceChip s={src('§5.3.1', 8)} />
        </Card>

        <Card className="space-y-2">
          <h2 className="font-extrabold text-lg">היסטוריית תקלות</h2>
          <p>הבקר שומר את <b>10 התקלות האחרונות</b>, ולכל אחת את ערך מונה השעות. כשאין תקלה פעילה, אפשר לדפדף ברשומות עם החצים.</p>
          <SourceChip s={src('§6.2', 10)} />
        </Card>

        <Card className="space-y-2">
          <h2 className="font-extrabold text-lg">שני מוני שעות</h2>
          <p><b>מונה כולל:</b> רץ מרגע שיש מתח בבקר, וממנו נלקח הערך שבהיסטוריית התקלות.</p>
          <p><b>מונה מבער:</b> רץ רק כשהמבער עובד ויש אות להבה.</p>
          <p className="text-sm text-steam">מספר השעות בשורת התקלה הוא ערך מונה, לא תאריך ולא שעה ביום.</p>
          <SourceChip s={src('§8.6', 15)} />
        </Card>

        <Card className="space-y-2">
          <h2 className="font-extrabold text-lg">קיצורי מצב בצג</h2>
          <ul className="grid grid-cols-1 gap-1.5">
            {MODES.map(([k, v]) => (
              <li key={k} className="row flex items-center gap-3 bg-bg/40 rounded-lg px-3 py-2">
                <Ltr className="font-mono font-bold w-8 text-accent">{k}</Ltr><span>{v}</span>
              </li>
            ))}
          </ul>
          <p>כשלא מוצג קיצור, המבער פועל במצב אוטומטי.</p>
          <SourceChip s={src('§9.1', 17)} />
        </Card>

        <Card className="space-y-2">
          <h2 className="font-extrabold text-lg">מה זה זמן בטיחות</h2>
          <p>בזמן ההתנעה יש פרק זמן מוגדר שבו הבקר מצפה לזהות להבה. בהתנעה עם מבער הצתה יש זמן בטיחות ראשון ושני, ובלי מבער הצתה יש זמן אחד.</p>
          <p className="text-sm text-steam">כלל של האפליקציה (לא מהספר): אלה פרמטרים מוגנים. רק גורם מורשה משנה אותם. האפליקציה לא ממליצה על ערך.</p>
          <SourceChip s={src('§4', 6)} />
          <SourceChip s={src('§8.7', 16)} />
        </Card>

        <Accordion title="להבה בעין מול אות להבה (הסבר האפליקציה, לא מהספר)">
          <p>להבה שאדם ראה בעיניים היא דיווח שטח. אות להבה הוא מה שהבקר זיהה בעצמו. האפליקציה שומרת אותם בשדות נפרדים ולא מסיקה אחד מהשני.</p>
        </Accordion>
      </div>
    </div>
  );
}
