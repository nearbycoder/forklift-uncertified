// Assemble the static site in dist/. No bundler: the browser gets the same
// modules you edit. The site works from any folder, including a GitHub Pages
// project path.
import {cpSync,existsSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join,dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url)),dist=join(root,'dist');
if(!existsSync(join(root,'web/shift.wasm')))throw new Error('web/shift.wasm is missing. Run npm run compile.');
rmSync(dist,{recursive:true,force:true});
cpSync(join(root,'web'),dist,{recursive:true,filter:p=>!p.endsWith('.test.mjs')});
cpSync(join(root,'content'),join(dist,'content'),{recursive:true});
for(const f of ['LICENSE','NOTICE.md'])cpSync(join(root,f),join(dist,f));

const files=[];
(function walk(dir){for(const f of readdirSync(dir)){const p=join(dir,f);statSync(p).isDirectory()?walk(p):files.push(p)}})(dist);

// content/ sits beside web/ in the repository and inside the site here.
for(const p of files.filter(p=>/\.m?js$/.test(p))) {
  const s=readFileSync(p,'utf8'),up=relative(dirname(p),dist).split('\\').join('/')||'.';
  const t=s.replace(/(['"])(?:\.\.\/)+content\//g,`$1${up}/content/`);
  if(t!==s)writeFileSync(p,t);
}

// Every relative import, asset URL and link has to land on a real file.
const missing=[];
for(const p of files.filter(p=>/\.(m?js|html|css)$/.test(p))) {
  const s=readFileSync(p,'utf8');
  const refs=[...s.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g),...s.matchAll(/new URL\(['"](\.{1,2}\/[^'"]+)['"]\s*,/g),
    ...(p.endsWith('.html')?s.matchAll(/(?:src|href|srcset|poster)="([^"#:]+)"/g):[]),...(p.endsWith('.css')?s.matchAll(/url\(['"]?([^'")#:]+)['"]?\)/g):[])];
  for(const [,ref] of refs) {
    const target=resolve(dirname(p),ref.split('?')[0]);
    if(!existsSync(target))missing.push(relative(dist,p)+' -> '+ref);
  }
}
if(missing.length)throw new Error('Broken references:\n'+missing.join('\n'));
writeFileSync(join(dist,'.nojekyll'),'');
const bytes=files.reduce((n,p)=>n+statSync(p).size,0);
console.log(`dist/: ${files.length} files, ${(bytes/1048576).toFixed(1)} MB`);
