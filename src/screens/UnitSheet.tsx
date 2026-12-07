import type { Variant } from '../engine/types';
import { Choice, Ltr } from '../ui/parts';

export function UnitSheet({ variant, onPick, onClose, unitTag = 'DEMO-UNIT-01', live }: {
  variant: Variant | null; onPick: (v: Variant | null) => void; onClose: () => void; unitTag?: string; live?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div role="dialog" aria-label="בחירת יחידה" onClick={(e) => e.stopPropagation()}
        className="enter w-full max-w-[520px] bg-card rounded-t-3xl border-t border-line p-5 pb-8 space-y-3">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-line" />
        <h2 className="text-xl font-extrabold">יחידה: <bdi>{unitTag}</bdi></h2>
        <p className="text-sm text-mute">{live ? 'מה כתוב בתווית הסוג של הבקר? הבחירה נשמרת רק לחיפוש הנוכחי, כדיווח שטח. עדכון קבוע של היחידה נעשה רק אחרי צילום התווית.' : 'מה כתוב בתווית הסוג של הבקר? בדמו אפשר להחליף כדי לראות איך התשובה משתנה.'}</p>
        <Choice label={<Ltr>ETAMATIC OEM</Ltr>} selected={variant === 'OEM'} onClick={() => onPick('OEM')} />
        <Choice label={<Ltr>ETAMATIC S OEM</Ltr>} selected={variant === 'S_OEM'} onClick={() => onPick('S_OEM')} />
        <Choice label="לא ידוע עדיין" sub="המצב האמיתי כרגע: התווית לא צולמה" selected={variant === null} onClick={() => onPick(null)} />
      </div>
    </div>
  );
}
