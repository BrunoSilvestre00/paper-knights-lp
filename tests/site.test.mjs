import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile,stat,readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { translations,resolveLocale } from '../i18n.js';
import { realms,characters } from '../game-data.js';
import config from '../site.config.js';
import { platformIcons } from '../platform-icons.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const html=await readFile(path.join(root,'index.html'),'utf8');

test('all three locales cover the complete interface and accessible labels',()=>{
  assert.deepEqual(Object.keys(translations),['pt-BR','en-US','es-ES']);
  const keys=Object.keys(translations['pt-BR']).sort();
  const used=[...html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)].map(match=>match[1]);
  for(const [locale,catalog] of Object.entries(translations)){
    assert.deepEqual(Object.keys(catalog).sort(),keys,locale);
    for(const key of [...used,...keys])assert.ok(typeof catalog[key]==='string' && catalog[key].trim(),`${locale}: ${key}`);
  }
});
test('language resolution respects explicit URLs, saved preference, then browser',()=>{
  assert.equal(resolveLocale('es-ES','pt-BR','en-US'),'es-ES');
  assert.equal(resolveLocale(null,'en_US','pt-BR'),'en-US');
  assert.equal(resolveLocale(null,null,'pt-PT'),'pt-BR');
  assert.equal(resolveLocale('invalid',null,'es-MX'),'es-ES');
  assert.equal(resolveLocale(null,null,'ja-JP'),'en-US');
});
test('store links are honestly coming soon, with all three platform icons',()=>{
  assert.deepEqual(Object.keys(config.stores),['steam','itch','play']);
  for(const [id,url] of Object.entries(config.stores)){
    assert.equal(url,'');assert.match(platformIcons[id],/^<svg/);
  }
  assert.doesNotMatch(html,/href=["']#["']/);
  assert.doesNotMatch(html,/href=["']https:\/\/(?:store\.steampowered|play\.google|[^/]+\.itch\.io)/);
});
test('realms match the campaign and have three localized names',async()=>{
  assert.equal(realms.length,36);
  assert.equal(new Set(realms.map(r=>r.id)).size,36);
  assert.deepEqual(realms.slice(0,3).map(r=>r.id),['verdant_fields','macucos_farm','whispering_woods']);
  for(const world of [0,1,2])assert.equal(realms.filter(r=>r.world===world).length,12);
  for(const realm of realms){
    for(const locale of Object.keys(translations))assert.ok(realm.names[locale]?.trim());
    await stat(path.join(root,`assets/realms/${realm.id}.webp`));
    await stat(path.join(root,`assets/badges/${realm.id}.webp`));
  }
});
test('realms are a carousel instead of an expanding grid',async()=>{
  for(const id of ['realms-track','realms-prev','realms-next','realms-dots'])assert.match(html,new RegExp(`id="${id}"`));
  assert.doesNotMatch(html,/more-realms/);
  assert.match(await readFile(path.join(root,'styles.css'),'utf8'),/scroll-snap-type:x mandatory/);
});
test('each class has six distinct gallery portraits and translated names',async()=>{
  for(const role of ['tank','melee','ranged'])assert.equal(characters.filter(c=>c.role===role && !c.id.startsWith('default_')).length,6);
  for(const character of characters){
    for(const locale of Object.keys(translations))assert.ok(character.names[locale]?.trim());
    await stat(path.join(root,`assets/characters/${character.id}.webp`));
  }
});
test('static references and anchor targets work under a repository subpath',async()=>{
  const refs=[...html.matchAll(/(?:src|href|poster)="\.\/([^"#?]+)"/g)].map(m=>m[1]);
  const css=await readFile(path.join(root,'styles.css'),'utf8');
  refs.push(...[...css.matchAll(/url\(['"]\.\/([^'"]+)['"]\)/g)].map(m=>m[1]));
  for(const ref of refs)assert.ok((await stat(path.join(root,path.extname(ref)?ref:`${ref}.html`))).isFile(),ref);
  const ids=new Set([...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
  for(const match of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.has(match[1]),match[1]);
  assert.doesNotMatch(html,/(?:src|href|poster)="\/(?!\/)/);
});
test('no video files are hosted here and motion preferences are respected',async()=>{
  assert.doesNotMatch(html,/<video/);
  for(const file of await readdir(path.join(root,'assets'),{recursive:true}))assert.doesNotMatch(file,/\.(?:mp4|webm|mov|avi|mkv)$/i);
  assert.match(html,/class="skip-link"/);
  assert.match(await readFile(path.join(root,'styles.css'),'utf8'),/prefers-reduced-motion/);
});
test('teaser loads YouTube only after a click and still works as a link',async()=>{
  assert.doesNotMatch(html,/<iframe/);
  assert.match(html,/id="play-teaser" href="https:\/\/youtu\.be\//);
  assert.match(await readFile(path.join(root,'app.js'),'utf8'),/youtube-nocookie\.com\/embed\//);
});
test('no secrets, game source, executable or giant media are published',async()=>{
  async function walk(folder){for(const entry of await readdir(folder,{withFileTypes:true})){const file=path.join(folder,entry.name);if(entry.isDirectory())await walk(file);else{assert.ok((await stat(file)).size<25*1024*1024,file);assert.doesNotMatch(entry.name,/\.(?:exe|dll|so|pck|cfg)$/i);}}}
  await walk(path.join(root,'assets'));
  const workflow=await readFile(path.join(root,'.github/workflows/pages.yml'),'utf8');
  assert.match(workflow,/workflow_dispatch:/);assert.match(workflow,/path: _site/);
});
test('terms and privacy exist in all three languages and are published and linked',async()=>{
  const build=await readFile(path.join(root,'scripts/build.mjs'),'utf8');
  for(const file of ['terms.html','privacy.html']){
    const page=await readFile(path.join(root,file),'utf8');
    const articles=page.split('<article ').slice(1);
    assert.deepEqual(articles.map(a=>a.match(/lang="([^"]+)"/)[1]),Object.keys(translations));
    assert.equal(new Set(articles.map(a=>(a.match(/<(?:h2|li)>/g)||[]).length)).size,1,file);
    for(const article of articles)assert.match(article,/paperknights\.game@gmail\.com/);
    assert.ok(html.includes(`href="./${file.replace('.html','')}"`));assert.ok(build.includes(`'${file}'`));
  }
});
