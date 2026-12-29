// Supabase Edge Function "ask" (AI assistant pilot, Meni 8.12.2026). Source file: bundled by scripts/build_ask_function.mjs
// into supabase/functions/ask/index.ts (one file, so it can also be pasted in the Supabase dashboard editor).
// Flow: signed-in user + access check + daily quota → safety pre-check (no AI call) → verified content read with the
// USER's sign-in (RLS) → Claude picks catalog ids → server keeps only known ids → log → answer.
// Secret: ANTHROPIC_API_KEY (Edge Function secrets). SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY (log and
// giving a question back, server only) are provided by Supabase.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';
import mmtGaps from '../../src/hmi/gaps-mmt.json';
import hmiGaps from '../../src/hmi/gaps.json';
import rwfGaps from '../../src/hmi/gaps-rwf.json';
import {
  cautionBlocks, finishAnswer, ANSWER_SCHEMA, MODEL, QUESTION_MAX, REFER_TEXT, allCatalog, bookCatalog, lamtecCatalog, needsReferral, systemPrompt, validateAnswer,
  type AskAnswer, type AskTopic, type Catalog, type CodeRow, type CaseRow, type ParamCatalogRow, paramsCatalog, readingHints, type AskImageIn, checkImages, IMAGES_PROMPT, WEB_DOMAINS, WEB_MAX_SEARCHES, webBlocks, webSystemPrompt, type BookEntryRow, type BookGuideRow,
} from '../../src/ai/core';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Response | Promise<Response>): void };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const VISIBLE = ['verified', 'partially_verified'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'auth' }, 401);

  let topic: AskTopic; let question: string; let web = false; let images: AskImageIn[] | null = [];
  try {
    const b = await req.json() as { topic?: unknown; question?: unknown; images?: unknown };
    web = b.topic === 'web';
    images = web ? [] : checkImages(b.images);
    if (images === null) return json({ error: 'images' }, 400);
    topic = (web ? 'all' : b.topic ?? 'all') as AskTopic;
    if (!['all', 'mmt', 'lamtec', 'hmi', 'rwf'].includes(topic)) return json({ error: 'topic' }, 400);
    question = typeof b.question === 'string' ? b.question.replace(/\s+/g, ' ').trim() : '';
  } catch { return json({ error: 'body' }, 400); }
  if (question.length < 2 || question.length > QUESTION_MAX) return json({ error: 'length' }, 400);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false },
  });
  const admin = serverDb(db, auth);
  const log = (a: AskAnswer, model: string | null, inT: number | null, outT: number | null, dropped: string[] = []) => admin.log({
    p_topic: pics.length ? 'image' : topic, p_question: question, p_status: a.status,
    p_refs: a.blocks.flatMap((b) => (b.kind === 'ref' ? [b.ref] : [])), p_notes: a.blocks.flatMap((b) => (b.kind === 'note' ? [b.text] : b.kind === 'assess' ? [`[assess] ${b.text}`] : b.kind === 'explain' ? [`[explain] ${b.text}`] : [])).concat(dropped.map((d) => `[dropped] ${d}`)),
    p_model: model, p_in: inT, p_out: outT,
  });

  if (web) return askWeb(db, question, auth);
  const pics = images ?? [];
  // Questions with pictures cost more: they use the extra quota (photos are never stored, not even in the log).
  const refundOne = () => admin.refund(pics.length ? 'extra' : 'book');

  // Quota first: it also checks the user's access (blocked customer, other device, no site).
  const q = await db.rpc(pics.length ? 'ai_take_extra_quota' : 'ai_take_quota');
  if (q.error && pics.length && (q.error.code === '42883' || q.error.code === 'PGRST202')) return json({ error: 'busy' }, 503);
  if (q.error) return json({ error: 'access' }, 403);
  const left = q.data as number;
  if (left < 0) return json({ error: 'quota' }, 429);

  // Safety pre-check: reset, bypass, safety time, return to service ... never reach the AI.
  if (needsReferral(topic, question)) {
    const a: AskAnswer = { status: 'refer', blocks: [...cautionBlocks(question, 'refer'), { kind: 'note', text: REFER_TEXT }] };
    await log(a, null, null, null); await refundOne();
    return json({ ...a, left: left + 1 });
  }

  // Verified content only, read with the user's sign-in.
  let catalog: Catalog;
  const GAPS = { mmt: mmtGaps, hmi: hmiGaps, rwf: rwfGaps } as Record<'mmt' | 'hmi' | 'rwf', string[]>;
  const DOC_TOPIC: Record<string, 'mmt' | 'hmi' | 'rwf' | 'lam'> = { S5: 'mmt', S2: 'hmi', S4: 'rwf', S3: 'lam' };
  const [g, e, c, fc, pr] = await Promise.all([
    topic === 'lamtec' ? null : db.from('hmi_guides').select('id,title_he,intro_he,warning_he,steps,printed_page,source_document_id').eq('published', true).in('status', VISIBLE).order('sort').order('id'),
    topic === 'lamtec' ? null : db.from('hmi_entries').select('id,kind,title_he,body_he,effect_he,printed_page,source_document_id').eq('published', true).in('status', VISIBLE).order('id'),
    topic === 'all' || topic === 'lamtec' ? db.from('fault_codes').select('id,canonical_code,original_text,explanation_he,printed_page,fault_code_checks(text_he)').eq('published', true).in('status', VISIBLE).order('canonical_code') : null,
    topic === 'all' ? db.from('field_cases').select('id,title_he,codes,unit_label,symptoms,seen_he,outside_he,checks_he,outcome_he,resolution_he,status,field_case_checks(check_he,result_he,site_action)').eq('published', true).order('sort') : null,
    topic === 'all' || topic === 'lamtec' ? db.from('lamtec_parameters').select('param_no,title_he,text_he,printed_page').eq('published', true).in('status', VISIBLE).order('param_no') : null,
  ]);
  if (g?.error || e?.error || c?.error) { await refundOne(); return json({ error: 'content' }, 502); }
  const rowsOf = (t: 'mmt' | 'hmi' | 'rwf' | 'lam') => ({
    guides: ((g?.data ?? []) as (BookGuideRow & { source_document_id: string })[]).filter((x) => DOC_TOPIC[x.source_document_id] === t),
    entries: ((e?.data ?? []) as (BookEntryRow & { source_document_id: string })[]).filter((x) => DOC_TOPIC[x.source_document_id] === t),
    gaps: t === 'lam' ? [] : GAPS[t],
  });
  const codes = (c?.data ?? []) as unknown as CodeRow[];
  if (pr?.error) console.error('lamtec_parameters read failed', pr.error.message);
  const params = (pr?.data ?? []) as unknown as ParamCatalogRow[];
  if (fc?.error) console.error('field_cases read failed', fc.error.message);
  if (topic === 'all') catalog = allCatalog({ mmt: rowsOf('mmt'), hmi: rowsOf('hmi'), rwf: rowsOf('rwf'), lam: rowsOf('lam') }, codes, question, fc?.error ? [] : (fc?.data ?? []) as unknown as CaseRow[], params);
  else if (topic === 'lamtec') {
    const l = lamtecCatalog(codes, question); const p = paramsCatalog(params, question);
    catalog = { text: `${l.text}\n\n${p.text}`, ids: new Set([...l.ids, ...p.ids]), detail: [l.detail, p.detail, readingHints(question)].filter(Boolean).join('\n\n') };
  }
  else { const r = rowsOf(topic); catalog = bookCatalog(topic, r.guides, r.entries, r.gaps); }
  if (pr?.error) catalog.detail = `${catalog.detail ?? ''}\n\nרשימת הפרמטרים של LAMTEC לא נטענה הפעם. אם השאלה על פרמטר, כתוב שהרשימה לא נטענה וכדאי לשאול שוב בעוד כמה דקות. אל תכתוב שזה לא בספר.`;
  if (catalog.ids.size === 0) { await refundOne(); return json({ error: 'content' }, 502); }

  try {
    const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY'), timeout: 60_000, maxRetries: 1 });
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
      system: [
        { type: 'text', text: systemPrompt(topic) },
        { type: 'text', text: `CATALOG\n${catalog.text}`, cache_control: { type: 'ephemeral', ttl: '1h' } },
      ],
      messages: [{ role: 'user', content: [
        ...pics.flatMap((p, i) => [
          { type: 'text', text: p.label || `תמונה ${i + 1}` },
          { type: 'image', source: { type: 'base64', media_type: p.media_type, data: p.data } },
        ]),
        { type: 'text', text: `${pics.length ? `${IMAGES_PROMPT}\n\n` : ''}${catalog.detail ? `${catalog.detail}\n\n` : ''}שאלת הטכנאי:\n${question}` },
      ] }],
    } as never) as unknown as { stop_reason: string; content: { type: string; text?: string }[]; usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number }; model: string };

    const inT = res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0);
    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') {
      const a: AskAnswer = { status: 'error', blocks: [] };
      await log(a, res.model, inT, res.usage.output_tokens); await refundOne();   // no answer = no question counted
      return json({ ...a, left: left + 1 });
    }
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
    let parsed: unknown = null;
    try { parsed = JSON.parse(text); } catch { parsed = null; }
    const { dropped = [], ...a } = finishAnswer(validateAnswer(parsed, catalog.ids, pics.length > 0), question, catalog.ids);
    // What the checks took out is kept in the owner's log, and the technician is told that something was.
    await log(a, res.model, inT, res.usage.output_tokens, dropped);
    return json({ ...a, left, ...(dropped.some((d) => /^(?:explain|assess|seen) /.test(d)) ? { cut: true } : {}) });
  } catch (err) {
    console.error('ask: AI call failed', err instanceof Error ? err.message : err);
    await refundOne();
    return json({ error: 'ai' }, 503);
  }
});

type Db = ReturnType<typeof createClient>;
type WebRes = { stop_reason: string; content: unknown[]; usage: { input_tokens: number; output_tokens: number; server_tool_use?: { web_search_requests?: number } }; model: string };

/** The question log and giving a question back are written only by the server (service role): a signed-in user could
 *  otherwise give themselves unlimited questions or fill the log (code review 29.12.2026). */
function serverDb(db: Db, auth: string) {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let user: Promise<string | undefined> | undefined;
  const uid = () => (user ??= db.auth.getUser(auth.replace(/^Bearer\s+/i, '')).then((r: { data: { user?: { id: string } | null } }) => r.data.user?.id));
  const call = async (fn: string, args: Record<string, unknown>) => {
    const p_user = await uid();
    if (!p_user) { console.error(fn, 'no user for this sign-in'); return; }
    const { error } = await admin.rpc(fn as never, { p_user, ...args } as never);
    if (error) console.error(fn, error.message);
  };
  return {
    log: (args: Record<string, unknown>) => call('ai_log_server', args),
    refund: (kind: 'book' | 'extra') => call(kind === 'extra' ? 'ai_refund_extra_quota' : 'ai_refund_book_quota', {}),
  };
}

/** Stage 3 (Meni, 10.12.2026): search the manufacturer sites only. Own daily quota (searches cost more). Only sentences
 *  that cite a page on an allowed site, and pass the safety filter, reach the technician, each with its links. */
async function askWeb(db: Db, question: string, auth: string): Promise<Response> {
  const admin = serverDb(db, auth);
  const refund = () => admin.refund('extra');
  const log = (a: AskAnswer, model: string | null, inT: number | null, outT: number | null) => admin.log({
    p_topic: 'web', p_question: question, p_status: a.status, p_refs: [],
    p_notes: a.blocks.flatMap((b) => (b.kind === 'web' ? [`[web] ${b.text} | ${b.sources.map((x) => x.url).join(' ')}`] : b.kind === 'note' ? [b.text] : [])),
    p_model: model, p_in: inT, p_out: outT,
  });
  const q = await db.rpc('ai_take_extra_quota');
  if (q.error) return json({ error: q.error.code === '42883' || q.error.code === 'PGRST202' ? 'busy' : 'access' }, q.error.code === '42883' || q.error.code === 'PGRST202' ? 503 : 403);
  const left = q.data as number;
  if (left < 0) return json({ error: 'quota' }, 429);
  if (needsReferral('all', question)) {
    const a: AskAnswer = { status: 'refer', blocks: [{ kind: 'note', text: REFER_TEXT }] };
    await log(a, null, null, null); await refund();
    return json({ ...a, left: left + 1 });
  }
  try {
    // Time: the app waits up to 120 s, the Edge Function may run up to 150 s. One call at most 55 s, no SDK retry,
    // and no second round after 60 s. Searches: WEB_MAX_SEARCHES in total for the question, over all rounds.
    const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY'), timeout: 55_000, maxRetries: 0 });
    const started = Date.now(); let searches = 0;
    const messages: { role: 'user' | 'assistant'; content: unknown }[] = [{ role: 'user', content: question }];
    const content: unknown[] = []; let inT = 0; let outT = 0; let model = MODEL; let stop = '';
    // pause_turn: the server-side search loop paused; send the paused turn back unchanged to let it finish (at most 3 rounds).
    for (let round = 0; round < 2; round++) {
      const res = await client.beta.messages.create({
        model: MODEL, max_tokens: 8000,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        output_config: { effort: 'medium' },
        system: webSystemPrompt(),
        tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: WEB_MAX_SEARCHES, allowed_domains: WEB_DOMAINS }],
        messages,
      } as never) as unknown as WebRes;
      content.push(...res.content); inT += res.usage.input_tokens; outT += res.usage.output_tokens; model = res.model; stop = res.stop_reason;
      searches += res.usage.server_tool_use?.web_search_requests ?? 0;
      if (stop !== 'pause_turn' || searches >= WEB_MAX_SEARCHES || Date.now() - started > 60_000) break;
      messages.push({ role: 'assistant', content: res.content });
    }
    if (stop === 'refusal' || stop === 'max_tokens') {
      const a: AskAnswer = { status: 'error', blocks: [] };
      await log(a, model, inT, outT); await refund();
      return json({ ...a, left: left + 1 });
    }
    // A paused turn that did not finish still has whole cited paragraphs; the unfinished tail has no citation.
    const blocks = webBlocks(content);
    const a: AskAnswer = blocks.length ? { status: 'answered', blocks }
      : { status: 'not_in_book', blocks: [{ kind: 'note', text: 'לא נמצא מידע מתאים באתרי היצרנים.' }] };
    await log(a, model, inT, outT);
    return json({ ...a, left });
  } catch (err) {
    console.error('ask web: AI call failed', err instanceof Error ? err.message : err);
    await refund();
    return json({ error: 'ai' }, 503);
  }
}
