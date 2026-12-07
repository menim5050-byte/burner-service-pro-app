import { Card, Ltr, Tag, TopBar } from '../ui/parts';

const DOCS = [
  { id: 'S1', title: 'LAMTEC Quick Reference – ETAMATIC OEM / S OEM', pub: 'DLT2015-22-aEN-007 · 2022 · 24 עמ׳', status: 'מקור כללי למשפחה', tone: 'ok' as const,
    note: 'מדריך מקוצר. מאמת את רצף ההתנעה, ההיסטוריה ומוני השעות. H009 לא מופיע בו.' },
  { id: 'S2', title: 'UNICAL – הוראות הפעלה ללוח הדוד', pub: '64 עמ׳', status: 'תחולה לא אומתה', tone: 'steam' as const,
    note: 'לוח PLC ומסך Weintek. לא מזכיר את בקר LAMTEC.' },
  { id: 'S3', title: 'LAMTEC Manual – ETAMATIC OEM / S OEM (ספר מלא)', pub: 'DLT2008-16-aEN-067 · 2016 · 160 עמ׳', status: 'מקור ראשי', tone: 'ok' as const,
    note: 'כולל את רשימת קודי התקלה (§10.4, עמ׳ 76–). H009 בעמוד 77 / PDF 78. חל על OEM ועל S OEM בכל תצורה.' },
];

export function Sources({ onBack }: { onBack: () => void }) {
  return (
    <div className="enter">
      <TopBar title="ספרות ומקורות" onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        {DOCS.map((d) => (
          <Card key={d.title} className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="font-bold"><Ltr className="text-accent me-1">{d.id}</Ltr> <bdi>{d.title}</bdi></div>
              <Tag tone={d.tone}>{d.status}</Tag>
            </div>
            <div className="text-sm text-mute"><bdi>{d.pub}</bdi></div>
            <p className="text-sm">{d.note}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
