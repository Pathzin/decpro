// Developer-only navigation snapshot. Existing migrations remain authoritative.
// No network, credentials, deployed database or professional records are read.
import { writeFileSync } from 'node:fs';
import { fixture } from '../tests/macrophase-fixture.mjs';
const { db } = await fixture();
try {
  const { rows } = await db.query('select id,name,display_name,slug,seo_slug,aliases,icon,sort_order,active,is_featured,description from provider_categories order by sort_order,id');
  writeFileSync('src/components/landing/catalog-snapshot.json', JSON.stringify(rows, null, 2) + '\n');
  console.log(JSON.stringify({ categories: rows.length }));
} finally { await db.close(); }
