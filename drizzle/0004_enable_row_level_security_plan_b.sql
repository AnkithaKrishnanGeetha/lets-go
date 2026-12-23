-- Supabase-specific: switch on row-level security with NO policies for the Plan B tables.
-- Only the backend (direct Postgres connection) can read or write; Supabase's public API gets nothing.
ALTER TABLE "plan_b_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "options" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;
