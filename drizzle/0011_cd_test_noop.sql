-- Task 12f: does nothing on purpose. It exists only to prove the migration workflow
-- (.github/workflows/migrate.yml) end to end with a real migration: after the merge it is applied
-- to the preview database, then production, and both ledgers grow from 11 to 12 rows.
-- No table, data or permission changes. Kept in the history like every migration.
SELECT 1;
