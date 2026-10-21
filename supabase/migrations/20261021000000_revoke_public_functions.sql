-- Security pass (2026-10-21): no database function is callable by signed-out visitors.
-- rls_auto_enable is an event-trigger helper (auto-enables RLS on new public tables); it never needs to be called
-- through the API. Tag functions are for signed-in users only (they already act only on the caller's rows).
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.merge_tag(text, text) from public, anon;
revoke execute on function public.rename_tag(text, text) from public, anon;
grant execute on function public.merge_tag(text, text) to authenticated;
grant execute on function public.rename_tag(text, text) to authenticated;
