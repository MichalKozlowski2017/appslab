/**
 * Creates the tables (safe to run repeatedly). With --prune deletes words older than 24 months (privacy policy).
 *   DATABASE_URL="$(npx -y neonctl@8.23.2 connection-string --project-id <letters-stats project id> --pooled --org-id org-aged-queen-19347726)" node scripts/migrate.ts [--prune]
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
  const rows = await db.query(`DELETE FROM unknown_words WHERE ts < now() - interval '24 months' RETURNING id`);
  console.log(`deleted: ${rows.length}`);
}
const [count] = await db.query('SELECT count(*) AS n FROM unknown_words');
console.log(`unknown words in the database: ${count?.n}`);
