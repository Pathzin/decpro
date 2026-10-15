// Test/render fixtures follow moved route modules; runtime URLs are unchanged.
import {readFileSync as readNative,existsSync as existsNative} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,relative} from 'node:path';
const routes=JSON.parse(readNative(new URL('./workspace-route-files.json',import.meta.url),'utf8'));
export function sourceFile(input){if(typeof input!=='string'&&!(input instanceof URL))return input;const path=input instanceof URL?fileURLToPath(input):input,key=relative(process.cwd(),resolve(path)).replaceAll('\\','/');return routes[key]?resolve(routes[key]):input;}
export function readFileSync(input,...options){return readNative(sourceFile(input),...options);}
export function existsSync(input){return existsNative(sourceFile(input));}
