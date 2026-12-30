-- D-177: Groq joins the paste-your-own-key providers (free tier, ~1,000 requests a day).
alter table public.ai_connections drop constraint ai_connections_provider_check;
alter table public.ai_connections add constraint ai_connections_provider_check
  check (provider in ('openrouter', 'gemini', 'openai', 'anthropic', 'groq'));
