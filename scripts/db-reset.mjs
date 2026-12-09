// npm run db:reset: the local database as a first deploy makes it (schema, then seed), and no uploads: ids start again, so old files
// would turn up under new products. Local container irarm-db and .preview-uploads/ only.
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, ensureDb, sql } from './lib/docker.mjs';
ensureDb();
const tables = sql('SHOW TABLES').split('\n').filter(Boolean);
sql(`SET FOREIGN_KEY_CHECKS=0;${tables.map((t) => `DROP TABLE \`${t}\`;`).join('')}`);
for (const f of ['schema.sql', 'seed.sql']) sql(readFileSync(join(ROOT, 'database', f), 'utf8'));
// the folder itself stays: the running preview has it mounted
const up = join(ROOT, '.preview-uploads');
if (existsSync(up)) for (const f of readdirSync(up)) rmSync(join(up, f), { recursive: true, force: true });
console.log('database:', sql('SELECT CONCAT((SELECT COUNT(*) FROM products), " products, ", (SELECT COUNT(*) FROM posts), " posts")'));
