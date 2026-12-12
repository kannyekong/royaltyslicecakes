import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const kit=path.dirname(fileURLToPath(import.meta.resolve('@freecss/template-kit/runtime/site.js')));
const assets=path.join(root,'public/assets');
await mkdir(path.join(assets,'css'),{recursive:true});await mkdir(path.join(assets,'js'),{recursive:true});
await writeFile(path.join(assets,'css/site.css'),await readFile(path.join(kit,'../styles/base.css'),'utf8')+'\n'+await readFile(path.join(root,'src/theme.css'),'utf8'));
await writeFile(path.join(assets,'js/site.js'),await readFile(path.join(kit,'site.js'),'utf8')+'\n'+await readFile(path.join(root,'src/browser.js'),'utf8'));
