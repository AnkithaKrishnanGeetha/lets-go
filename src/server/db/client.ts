import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Database = ReturnType<typeof createDatabase>;

function createDatabase(url: string) {
  return drizzle(postgres(url), { schema });
}

// One client for the whole server process. Created on first use, so importing
// this file never opens a connection (tests and builds stay quiet).
let database: Database | undefined;

export function getDb(): Database {
  if (database) return database;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  database = createDatabase(url);
  return database;
}
