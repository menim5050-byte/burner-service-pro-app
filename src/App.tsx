import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { decide } from './engine';
import type { CatalogSnapshot, Decision, UnitProfile, UserInput, Variant } from './engine';
import { Home } from './screens/Home';
import { FaultFlow } from './screens/FaultFlow';
import { Result } from './screens/Result';
import { Summary } from './screens/Summary';
import { Learn } from './screens/Learn';
import { Log, type LogEntry } from './screens/Log';
import { Sources } from './screens/Sources';
import { UnitSheet } from './screens/UnitSheet';
import { Hmi } from './screens/Hmi';
import { Ask, freshAsk, type AskState } from './screens/Ask';
import { FieldCasesScreen } from './screens/FieldCases';
import { CaseActions, NewCase } from './screens/AdminFieldCases';
import { ParamsScreen, catalogParamHints } from './screens/Params';
import { routeOf } from './engine/query';
import { PanelData } from './screens/PanelData';
import type { PanelFilesApi } from './data/api';
import type { AskAnswer, AskMode } from './ai/core';
import type { AskImage } from './ai/media';
import { MMT_BOOK, RWF_BOOK } from './hmi/screens';
import type { HmiCatalog, HmiImage } from './hmi/types';
import { Btn, Footer } from './ui/parts';
import { ReaderBar, useReader } from './speech/Reader';

export type Screen = 'home' | 'fault' | 'result' | 'summary' | 'learn' | 'log' | 'sources' | 'hmi' | 'rwf' | 'mmt' | 'ask' | 'cases' | 'paneldata' | 'params';

export const emptyInput = (rawText = ''): UserInput => ({
  rawText, displayKind: 'unknown', stage: 'unknown', fieldReports: [], hypotheses: [],
});

const EMPTY: HmiCatalog = { contentVersion: '', items: [], gaps: [] };

const LOG_KEY = 'bsp-demo-log';
function loadLog(): LogEntry[] {
  try { return JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]') as LogEntry[]; } catch { return []; }
}

/** What differs between the demo prototype and the live app. */
export interface AppEnv {
  live: boolean;
  catalog: CatalogSnapshot;
  hmi: HmiCatalog;
  /** Siemens RWF55 load controller (book S4). Same screens as the HMI module. */
  rwf?: HmiCatalog;
  /** MMT 452 capacitive level probe calibration (book S5). Same screens as the HMI module. */
  mmt?: HmiCatalog;
  /** Operating chapters of the LAMTEC book (S3), shown inside the assistant's answers. */
  lam?: HmiCatalog;
  makeProfile: (variant: Variant | null) => UnitProfile;
  unitTag: string;
  /** Live only: company / site name of the unit. */
  siteName?: string | undefined;
  /** Live only: company phone, shown in the unit pill. */
  sitePhone?: string | undefined;
  /** Live only: store the event on the server. */
  saveEvent?: (clientRequestId: string, input: UserInput, decision: Decision) => Promise<void>;
  /** Live only: read the unit's log from the server. */
  loadLog?: () => Promise<LogEntry[]>;
  banner?: ReactNode;
  onSignOut?: () => void;
  /** Owner tools (change the shared field password), shown on the literature screen only to an app owner. */
  admin?: ReactNode;
  /** Owner only: save and update field cases (the server checks it); called after each save to read them again. */
  onCasesChanged?: (() => Promise<boolean>) | undefined;
  /** Owner only: history files from the boiler panel's USB stick. */
  panelFiles?: PanelFilesApi | undefined;
  /** Live only: AI assistant pilot (server function "ask"). */
  ask?: (topic: AskMode, question: string, images?: AskImage[]) => Promise<AskAnswer>;
  /** Live only: book screenshots for a page range. */
  loadHmiImages?: (from: number, to: number) => Promise<HmiImage[]>;
}

export default function App({ env }: { env: AppEnv }) {
  const [screen, setScreen] = useState<Screen>('home');
  const [history, setHistory] = useState<Screen[]>([]);
  const [variant, setVariant] = useState<Variant | null>(null);
  const [unitOpen, setUnitOpen] = useState(false);
  const [input, setInput] = useState<UserInput>(emptyInput());
  const [log, setLog] = useState<LogEntry[]>(() => (env.live ? [] : loadLog()));

  const [logStatus, setLogStatus] = useState<'loading' | 'error' | 'ok'>('ok');
  const profile = useMemo(() => env.makeProfile(variant), [env, variant]);
  const decision: Decision = useMemo(() => decide(profile, input, env.catalog), [profile, input, env.catalog]);

  useEffect(() => {
    if (env.live) return;
    try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch { /* storage unavailable: keep in memory */ }
  }, [log, env.live]);

  const refreshLog = () => {
    if (!env.loadLog) return;
    setLogStatus('loading');
    env.loadLog().then((l) => { setLog(l); setLogStatus('ok'); }).catch(() => setLogStatus('error'));
  };
  useEffect(refreshLog, [env]);

  const go = (s: Screen) => { setHistory((h) => [...h, screen]); setScreen(s); window.scrollTo(0, 0); };
  const back = () => { setHistory((h) => { const prev = h[h.length - 1] ?? 'home'; setScreen(prev); return h.slice(0, -1); }); };
  const home = () => { setHistory([]); setScreen('home'); };

  const startFault = (raw = '') => { setInput(emptyInput(raw)); go('fault'); };
  const searchNow = (raw: string) => { setInput(emptyInput(raw)); go('result'); };
  const [askState, setAskState] = useState<AskState>(() => freshAsk());
  const [caseText, setCaseText] = useState('');
  const [paramQ, setParamQ] = useState('');
  const paramHints = useMemo(() => catalogParamHints(env.catalog.records), [env.catalog]);
  const openParam = (typed: string) => { setParamQ(typed); go('params'); };
  /** The same question again shows the answer already here; a new one starts fresh. */
  const openAsk = (typed: string) => { setAskState((x) => (x.q.trim() === typed.trim() && x.st.s !== 'error' ? x : freshAsk(typed, x.n + 1))); go('ask'); };
  /** A bare number that is also a LAMTEC parameter (729): the result says so. */
  const paramToo = /^\s*\d{2,3}\s*$/.test(input.rawText) ? env.catalog.params?.find((p) => p.no === input.rawText.trim())?.no : undefined;
  const homeSearch = (raw: string) => {
    const to = routeOf(raw, { params: !!env.catalog.params?.length, ask: !!env.ask });
    if (to === 'params') openParam(raw.trim()); else if (to === 'ask') openAsk(raw.trim()); else searchNow(raw);
  };

  const save = async (requestId: string) => {
    if (env.saveEvent) { await env.saveEvent(requestId, input, decision); refreshLog(); return; }
    const entry: LogEntry = { id: `${Date.now()}`, at: new Date().toLocaleString('he-IL'), decision };
    setLog((l) => [entry, ...l]);
  };

  // Field memory: how often the shown code is in this unit's log (the raw code as typed, compared without case/spaces).
  const codeHistory = useMemo(() => {
    const card = (decision.behind ?? decision).card;
    if (!card || !env.live) return undefined;
    const keys = new Set([card.canonicalCode, ...card.approvedAliases].map((x) => x.replace(/\s+/g, '').toUpperCase()));
    const hits = log.filter((e) => keys.has(e.decision.rawInput.replace(/\s+/g, '').toUpperCase()));
    return hits.length ? { count: hits.length, last: hits[0]!.at } : undefined;
  }, [decision, log, env.live]);

  const content = useRef<HTMLDivElement>(null);
  const reader = useReader(content, screen);
  const reading = reader.state.s === 'playing' || reader.state.s === 'paused';

  const unitLabel = variant ? (variant === 'OEM' ? 'ETAMATIC OEM' : 'ETAMATIC S OEM') : 'ETAMATIC · וריאנט לא ידוע';

  return (
    <div className="min-h-dvh max-w-[520px] mx-auto pb-24">
      {env.banner}
      {/* Everything inside this div is what the "הקראה" button reads. */}
      <div ref={content}>
      {screen === 'home' && (
        <Home unitTag={env.unitTag} unitLabel={unitLabel} onUnit={() => setUnitOpen(true)} onFault={() => startFault()} onLearn={() => go('learn')}
          onSearch={homeSearch} recent={log.slice(0, 3)} onLog={() => go('log')} onHmi={() => go('hmi')} onRwf={() => go('rwf')} onMmt={env.mmt ? () => go('mmt') : undefined} onAsk={env.ask ? () => go('ask') : undefined}
          onCases={env.catalog.fieldCases ? () => { setCaseText(''); go('cases'); } : undefined} onParams={env.catalog.params ? () => { setParamQ(''); go('params'); } : undefined} onPanelData={env.panelFiles ? () => go('paneldata') : undefined} />
      )}
      {screen === 'fault' && (
        <FaultFlow input={input} setInput={setInput} onBack={back} onDone={() => go('result')} />
      )}
      {screen === 'result' && (
        <Result decision={decision} input={input} setInput={setInput} onBack={back}
          setVariant={setVariant} onSummary={() => go('summary')} onRetype={() => startFault()} history={codeHistory}
          paramNo={paramToo} onParam={openParam} onAsk={env.ask ? openAsk : undefined} />
      )}
      {screen === 'summary' && <Summary decision={decision} onBack={back} onSave={save} onHome={home} />}
      {screen === 'learn' && <Learn onBack={back} />}
      {screen === 'log' && <Log entries={log} onBack={back} live={env.live} status={logStatus} onClear={env.live ? undefined : () => setLog([])} />}
      {screen === 'sources' && <Sources onBack={back} />}
      {screen === 'hmi' && <Hmi catalog={env.hmi} onBack={back} onBurner={home} loadImages={env.loadHmiImages} />}
      {screen === 'mmt' && <Hmi book={MMT_BOOK} catalog={env.mmt ?? { contentVersion: '', items: [], gaps: [] }} onBack={back} onBurner={home} loadImages={env.loadHmiImages} />}
      {screen === 'rwf' && <Hmi book={RWF_BOOK} catalog={env.rwf ?? { contentVersion: '', items: [], gaps: [] }} onBack={back} onBurner={home} loadImages={env.loadHmiImages} />}
      {screen === 'ask' && env.ask && (
        <Ask ask={env.ask} catalog={env.catalog} books={{ mmt: env.mmt ?? EMPTY, hmi: env.hmi, rwf: env.rwf ?? EMPTY, lam: env.lam ?? EMPTY }} loadImages={env.loadHmiImages} onBack={back} onCode={searchNow} onHome={home} state={askState} setState={setAskState}
          onSaveCase={env.onCasesChanged && env.catalog.fieldCases ? (text) => { setCaseText(text); go('cases'); } : undefined} />
      )}
      {screen === 'cases' && <FieldCasesScreen catalog={env.catalog} onBack={back}
        newCase={env.onCasesChanged && ((text, onSaved) => <NewCase catalog={env.catalog} text={text || caseText} startOpen={!!caseText} onChanged={env.onCasesChanged!} onSaved={() => { setCaseText(''); onSaved(); }} />)}
        actions={env.onCasesChanged && ((c) => <CaseActions c={c} catalog={env.catalog} onChanged={env.onCasesChanged!} />)} />}
      {screen === 'params' && <ParamsScreen params={env.catalog.params ?? []} initialQuery={paramQ} hints={{ ...paramHints, onFault: (code, typed) => { setParamQ(typed); searchNow(code); } }} onBack={back} />}
      {screen === 'paneldata' && env.panelFiles && <PanelData api={env.panelFiles} unitTag={env.unitTag} onBack={back} />}
      {screen === 'sources' && env.admin && <div data-noread className="px-4 pt-2">{env.admin}</div>}
      {screen === 'sources' && env.onSignOut && (
        <div className="px-4 pt-2"><Btn kind="ghost" className="w-full" onClick={env.onSignOut}>יציאה מהחשבון</Btn></div>
      )}
      </div>
      <Footer />
      <ReaderBar r={reader} />

      <nav className="fixed bottom-0 inset-x-0 bg-bg/95 backdrop-blur border-t border-line">
        <div className="max-w-[520px] mx-auto grid grid-cols-5">
          {([['home', 'בית', 'M3 11l9-7 9 7v9H3z'], ['hmi', 'בקר HMI', 'M3 4h18v12H3zM8 20h8M12 16v4M7 8h4M7 11h7'], ['log', 'יומן', 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4'], ['sources', 'ספרות', 'M4 4h11l5 5v11H4zM15 4v5h5']] as const).map(([s, label, d]) => (
            <button key={s} onClick={() => (s === 'home' ? home() : go(s))}
              className={`h-16 flex flex-col items-center justify-center gap-0.5 text-sm ${screen === s ? 'text-accent' : 'text-mute'}`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={d} /></svg>
              {label}
            </button>
          ))}
          <button onClick={reading ? reader.stop : reader.start} aria-label={reading ? 'עצור הקראה' : 'הקרא בקול את מה שכתוב במסך'}
            className={`h-16 flex flex-col items-center justify-center gap-0.5 text-sm ${reading ? 'text-accent' : 'text-mute'}`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={reading ? 'M6 6h12v12H6z' : 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11'} /></svg>
            {reading ? 'עצור' : 'הקראה'}
          </button>
        </div>
      </nav>

      {unitOpen && <UnitSheet unitTag={env.unitTag} live={env.live} variant={variant} onPick={(v) => { setVariant(v); setUnitOpen(false); }} onClose={() => setUnitOpen(false)} />}
    </div>
  );
}
