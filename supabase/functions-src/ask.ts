// Supabase Edge Function "ask" (AI assistant pilot, Meni 8.12.2026). Source file: bundled by scripts/build_ask_function.mjs
// into supabase/functions/ask/index.ts (one file, so it can also be pasted in the Supabase dashboard editor).
// Flow: signed-in user + access check + daily quota → safety pre-check (no AI call) → verified content read with the
// USER's sign-in (RLS) → Claude picks catalog ids → server keeps only known ids → log → answer.
// Secret: ANTHROPIC_API_KEY (Edge Function secrets). SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';
import mmtGaps from '../../src/hmi/gaps-mmt.json';
import hmiGaps from '../../src/hmi/gaps.json';
import rwfGaps from '../../src/hmi/gaps-rwf.json';
import {
  ANSWER_SCHEMA, MODEL, QUESTION_MAX, REFER_TEXT, allCatalog, bookCatalog, lamtecCatalog, needsReferral, systemPrompt, validateAnswer,
  type AskAnswer, type AskTopic, type Catalog, type CodeRow, type CaseRow, type BookEntryRow, type BookGuideRow,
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

  let topic: AskTopic; let question: string;
  try {
    const b = await req.json() as { topic?: unknown; question?: unknown };
    topic = (b.topic ?? 'all') as AskTopic;
    if (!['all', 'mmt', 'lamtec', 'hmi', 'rwf'].includes(topic)) return json({ error: 'topic' }, 400);
    question = typeof b.question === 'string' ? b.question.replace(/\s+/g, ' ').trim() : '';
  } catch { return json({ error: 'body' }, 400); }
  if (question.length < 2 || question.length > QUESTION_MAX) return json({ error: 'length' }, 400);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false },
  });
  const log = (a: AskAnswer, model: string | null, inT: number | null, outT: number | null) => db.rpc('ai_log', {
    p_topic: topic, p_question: question, p_status: a.status,
    p_refs: a.blocks.flatMap((b) => (b.kind === 'ref' ? [b.ref] : [])), p_notes: a.blocks.flatMap((b) => (b.kind === 'note' ? [b.text] : b.kind === 'assess' ? [`[assess] ${b.text}`] : [])),
    p_model: model, p_in: inT, p_out: outT,
  });

  // Quota first: it also checks the user's access (blocked customer, other device, no site).
  const q = await db.rpc('ai_take_quota');
  if (q.error) return json({ error: 'access' }, 403);
  const left = q.data as number;
  if (left < 0) return json({ error: 'quota' }, 429);

  // Safety pre-check: reset, bypass, safety time, return to service ... never reach the AI.
  if (needsReferral(topic, question)) {
    const a: AskAnswer = { status: 'refer', blocks: [{ kind: 'note', text: REFER_TEXT }] };
    await log(a, null, null, null); await db.rpc('ai_refund_quota');
    return json({ ...a, left: left + 1 });
  }

  // Verified content only, read with the user's sign-in.
  let catalog: Catalog;
  const GAPS = { mmt: mmtGaps, hmi: hmiGaps, rwf: rwfGaps } as Record<'mmt' | 'hmi' | 'rwf', string[]>;
  const DOC_TOPIC: Record<string, 'mmt' | 'hmi' | 'rwf'> = { S5: 'mmt', S2: 'hmi', S4: 'rwf' };
  const [g, e, c, fc] = await Promise.all([
    topic === 'lamtec' ? null : db.from('hmi_guides').select('id,title_he,intro_he,warning_he,steps,printed_page,source_document_id').eq('published', true).in('status', VISIBLE).order('sort').order('id'),
    topic === 'lamtec' ? null : db.from('hmi_entries').select('id,kind,title_he,body_he,effect_he,printed_page,source_document_id').eq('published', true).in('status', VISIBLE).order('id'),
    topic === 'all' || topic === 'lamtec' ? db.from('fault_codes').select('id,canonical_code,original_text,explanation_he,printed_page,fault_code_checks(text_he)').eq('published', true).in('status', VISIBLE).order('canonical_code') : null,
    topic === 'all' ? db.from('field_cases').select('id,title_he,codes,unit_label,symptoms,seen_he,outside_he,outcome_he,resolution_he,status,field_case_checks(check_he,result_he,site_action)').eq('published', true).order('sort') : null,
  ]);
  if (g?.error || e?.error || c?.error) { await db.rpc('ai_refund_quota'); return json({ error: 'content' }, 502); }
  const rowsOf = (t: 'mmt' | 'hmi' | 'rwf') => ({
    guides: ((g?.data ?? []) as (BookGuideRow & { source_document_id: string })[]).filter((x) => DOC_TOPIC[x.source_document_id] === t),
    entries: ((e?.data ?? []) as (BookEntryRow & { source_document_id: string })[]).filter((x) => DOC_TOPIC[x.source_document_id] === t),
    gaps: GAPS[t],
  });
  const codes = (c?.data ?? []) as unknown as CodeRow[];
  if (fc?.error) console.error('field_cases read failed', fc.error.message);
  if (topic === 'all') catalog = allCatalog({ mmt: rowsOf('mmt'), hmi: rowsOf('hmi'), rwf: rowsOf('rwf') }, codes, question, fc?.error ? [] : (fc?.data ?? []) as unknown as CaseRow[]);
  else if (topic === 'lamtec') catalog = lamtecCatalog(codes, question);
  else { const r = rowsOf(topic); catalog = bookCatalog(topic, r.guides, r.entries, r.gaps); }
  if (catalog.ids.size === 0) { await db.rpc('ai_refund_quota'); return json({ error: 'content' }, 502); }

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
      messages: [{ role: 'user', content: `${catalog.detail ? `${catalog.detail}\n\n` : ''}שאלת הטכנאי:\n${question}` }],
    } as never) as unknown as { stop_reason: string; content: { type: string; text?: string }[]; usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number }; model: string };

    const inT = res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0);
    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') {
      const a: AskAnswer = { status: 'error', blocks: [] };
      await log(a, res.model, inT, res.usage.output_tokens);
      return json({ ...a, left });
    }
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
    let parsed: unknown = null;
    try { parsed = JSON.parse(text); } catch { parsed = null; }
    const a = validateAnswer(parsed, catalog.ids);
    await log(a, res.model, inT, res.usage.output_tokens);
    return json({ ...a, left });
  } catch (err) {
    console.error('ask: AI call failed', err instanceof Error ? err.message : err);
    await db.rpc('ai_refund_quota');
    return json({ error: 'ai' }, 503);
  }
});
