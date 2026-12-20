-- Supabase-specific: switch on row-level security with NO policies.
-- Only the backend (direct Postgres connection) can read or write; Supabase's public API gets nothing.
ALTER TABLE "trips" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "activities" ENABLE ROW LEVEL SECURITY;
