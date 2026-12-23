-- Supabase-specific: switch on row-level security with NO policies for the rate-limit counters.
-- Only the backend (direct Postgres connection) can read or write; Supabase's public API gets nothing.
ALTER TABLE "rate_limits" ENABLE ROW LEVEL SECURITY;
