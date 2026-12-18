import { AboutContent, Btn } from '../ui/parts';

/** Shown when a trial ends (and after a reload, until a new trial link or a real sign-in): Meni 18.12,
 *  "שיראה חלון אודות בסוף אני רוצה למכור אפליקציות". */
export function TrialEnded({ invalidLink, onLogin }: { invalidLink?: boolean; onLogin: () => void }) {
  return (
    <div className="enter min-h-dvh max-w-[520px] mx-auto px-4 pt-10 pb-8 space-y-4">
      <div className="text-sm text-mute">Burner Service Pro</div>
      <h1 className="text-2xl font-extrabold">{invalidLink ? 'קישור הניסיון כבר לא פעיל' : 'זמן הניסיון הסתיים'}</h1>
      <p className="leading-relaxed">{invalidLink ? 'הקישור לא תקף, או שזמן הניסיון שלו הסתיים.' : 'תודה שניסית את העוזר לבקר מבער.'} לגישה מלאה, או לאפליקציה לציוד שלכם, אפשר לפנות אליי.</p>
      <div className="bg-card border border-line rounded-2xl p-5" role="region" aria-label="אודות האפליקציה">
        <h2 className="text-xl font-extrabold mb-3">אודות</h2>
        <AboutContent />
      </div>
      <Btn kind="soft" className="w-full" onClick={onLogin}>יש לי שם משתמש וסיסמה</Btn>
    </div>
  );
}
