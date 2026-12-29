-- Run after the server function that uses ai_log_server / ai_refund_book_quota is live.
revoke execute on function public.ai_refund_quota(), public.ai_log(text, text, text, text[], text[], text, int, int) from anon, public, authenticated;
