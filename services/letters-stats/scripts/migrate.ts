/**
 * Creates the tables (safe to run repeatedly). With --prune deletes words and events older than 24 months (privacy policy).
 *   DATABASE_URL="$(npx -y neonctl@8.23.2 connection-string --project-id nameless-mud-45095910 --pooled --org-id org-aged-queen-19347726)" node scripts/migrate.ts [--prune]
 */
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const db = neon(url);
const schema = readFileSync(new URL('../lib/schema.sql', import.meta.url), 'utf8');
const statements = schema
  .split(';')
  .map((s) => s.replace(/--.*$/gm, '').trim())
  .filter(Boolean);
for (const s of statements) await db.query(s);
console.log(`schema: ${statements.length} statements`);
if (process.argv.includes('--prune')) {
  const words = await db.query(`DELETE FROM unknown_words WHERE ts < now() - interval '24 months' RETURNING id`);
  const events = await db.query(`DELETE FROM events WHERE ts < now() - interval '24 months' RETURNING id`);
  console.log(`deleted: ${words.length} words, ${events.length} events`);
}
const [count] = await db.query('SELECT (SELECT count(*) FROM unknown_words) AS words, (SELECT count(*) FROM events) AS events');
console.log(`in the database: ${count?.words} unknown words, ${count?.events} events`);
