// Φτιάχνει το supabase/migrations/0002_catalog.sql από το platforma/assets/catalog.js,
// ώστε η φόρμα και η βάση να έχουν πάντα τις ίδιες ειδικότητες και περιοχές.
import { writeFileSync } from 'node:fs';
import '../platforma/assets/catalog.js';

const { specialties, areas } = globalThis.PLATFORM_CATALOG;
const q = (s) => `'${s.replaceAll("'", "''")}'`;
const rows = (groups) => groups
  .flatMap((g) => g.items.map(([slug, label]) => `  (${q(slug)}, ${q(label)}, ${q(g.label)})`))
  .join(',\n');
const upsert = (table, groups) => `insert into public.${table} (slug, label, group_label) values
${rows(groups)}
on conflict (slug) do update set label = excluded.label, group_label = excluded.group_label;
`;

writeFileSync(
  new URL('../supabase/migrations/0002_catalog.sql', import.meta.url),
  `-- Παράγεται από το scripts/build-seed.mjs. Μην το αλλάζεις με το χέρι.\n${upsert('specialties', specialties)}\n${upsert('areas', areas)}`
);
