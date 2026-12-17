import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.join(root,'_site');
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
for(const file of ['index.html','terms.html','privacy.html','legal.js','styles.css','app.js','i18n.js','site.config.js','game-data.js','platform-icons.js','assets']){
  await cp(path.join(root,file),path.join(output,file),{recursive:true});
}
await writeFile(path.join(output,'.nojekyll'),'');
console.log('Static site ready: _site/');
