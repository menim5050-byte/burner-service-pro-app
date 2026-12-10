-- Book sync gate, server side: run on the local DB loaded from the seeds AND on the live project; every line must match.
select 'e:'||source_document_id k, md5(string_agg(id||'|'||title_he||'|'||body_he||'|'||coalesce(effect_he,'')||'|'||status, '#' order by id)) from public.hmi_entries group by 1
union all select 'g:'||source_document_id, md5(string_agg(id||'|'||steps::text||'|'||status, '#' order by id)) from public.hmi_guides group by 1
union all select 'codes', md5(string_agg(id||'|'||coalesce(explanation_he,'')||'|'||status||'|'||printed_page||'|'||pdf_page, '#' order by id)) from public.fault_codes
union all select 'checks', md5(string_agg(id||'|'||text_en||'|'||text_he||'|'||status, '#' order by id)) from public.fault_code_checks
union all select 'checks-links', md5(string_agg(id||'|'||coalesce(checks_id,'')||'|'||coalesce(checks_see,''), '#' order by id)) from public.fault_codes
union all select 'params', md5(string_agg(id||'|'||param_no||'|'||text_en||'|'||text_he||'|'||coalesce(title_he,'')||'|'||printed_page||'|'||pdf_page||'|'||coalesce(default_value,'')||'|'||status, '#' order by id)) from public.lamtec_parameters
union all select 'params-links', md5(string_agg(id||'|'||param_refs::text, '#' order by id)) from public.fault_code_checks
union all select 'field-cases', md5(string_agg(id||'|'||codes::text||'|'||title_he||'|'||seen_he||'|'||book_he||'|'||outside_he||'|'||checks_he||'|'||traps_he||'|'||coalesce(outcome_he,'')||'|'||published::text, '#' order by id)) from public.field_cases
union all select 'en:'||source_document_id, md5(string_agg(id||'|'||title_en||'|'||coalesce(body_en,'')||'|'||coalesce(effect_en,'')||'|'||pdf_page, '#' order by id)) from public.hmi_entries group by 1 order by 1;
