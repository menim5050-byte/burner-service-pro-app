-- AI assistant: one entry point for all four books (Meni, 8.12.2026). The log accepts the new topics.
alter table public.ai_questions drop constraint if exists ai_questions_topic_check;
alter table public.ai_questions add constraint ai_questions_topic_check check (topic in ('all', 'mmt', 'lamtec', 'hmi', 'rwf'));
