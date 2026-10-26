-- Supabase grants new functions to anon by default; workspace_message is for signed-in accounts only.
revoke execute on function public.workspace_message(text, text) from anon;
