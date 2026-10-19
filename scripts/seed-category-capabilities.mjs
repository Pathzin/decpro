// Build-time artifact generator; never connects to a database.
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync,writeFileSync} from 'node:fs';
const exports={};vm.runInNewContext(ts.transpileModule(readFileSync('src/lib/category-capabilities.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});
const seed=Object.keys(exports.categoryDefinitions).map(id=>exports.getCategoryCapabilities(id));
const file='supabase/migrations/202610170001_decpro_category_workflows.sql';
const sql=readFileSync(file,'utf8');writeFileSync(file,sql.replace(/-- BEGIN CATEGORY SEED[\s\S]*?-- END CATEGORY SEED/,`-- BEGIN CATEGORY SEED\ninsert into public.provider_category_capabilities(category_id,capabilities,fields)\nselect c.id,ARRAY(select jsonb_array_elements_text(s->'capabilities')),s->'fields'\nfrom jsonb_array_elements($seed$${JSON.stringify(seed)}$seed$::jsonb) s join public.provider_categories c on c.id=s->>'category'\non conflict(category_id) do nothing;\n-- END CATEGORY SEED`));
