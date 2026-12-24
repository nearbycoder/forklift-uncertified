import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {extname,join,relative,resolve,isAbsolute} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',
  json:'application/json',wasm:'application/wasm',woff2:'font/woff2',webp:'image/webp',avif:'image/avif',jpg:'image/jpeg',
  png:'image/png',svg:'image/svg+xml',mp4:'video/mp4',mp3:'audio/mpeg',webm:'video/webm',ico:'image/x-icon',txt:'text/plain; charset=utf-8',
  webmanifest:'application/manifest+json',vtt:'text/vtt; charset=utf-8'};

export async function serve({port=0,dist=false,fixture=false}={}) {
  const bases={'':join(root,dist?'dist':'web')};
  if(!dist) bases.content=join(root,'content');
  if(fixture) bases.__fixture=join(root,'tests','fixture');
  const server=createServer((req,res)=>{
    if(!['GET','HEAD'].includes(req.method)) { res.writeHead(405).end(); return }
    let parts;
    try {parts=decodeURIComponent(new URL(req.url,'http://localhost').pathname).split('/').filter(Boolean)}
    catch {res.writeHead(400).end();return}
    let base=bases[''];
    if(parts[0] && Object.hasOwn(bases,parts[0])) base=bases[parts.shift()];
    const file=resolve(base,parts.join('/')||'index.html');
    const path=relative(base,file);
    if(!path || path.startsWith('..')||isAbsolute(path)||parts.some(p=>p.startsWith('.')||p.includes('\\')||p.includes('\0')||p.includes(':'))) {
      res.writeHead(400).end();return;
    }
    const stat=statSync(file,{throwIfNoEntry:false});
    if (!stat?.isFile()) {res.writeHead(404).end('Missing shipment');return}
    const headers={'Content-Type':types[extname(file).slice(1)]??'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes',
      'X-Content-Type-Options':'nosniff','Permissions-Policy':'xr-spatial-tracking=(self)'};
    let start=0,end=stat.size-1;
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'');
    if(range) {
      start=Number(range[1]); if(range[2]) end=Math.min(end,Number(range[2]));
      if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();return}
      headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size;
    }
    headers['Content-Length']=end-start+1;
    res.writeHead(range?206:200,headers);
    if(req.method==='HEAD'||!stat.size) {res.end();return}
    const stream=createReadStream(file,{start,end});
    stream.on('error',()=>res.destroy()).pipe(res);
    res.once('close',()=>stream.destroy());
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok));
  return {origin:'http://127.0.0.1:'+server.address().port,close(){server.closeAllConnections();server.close()}};
}

if (pathToFileURL(process.argv[1]??'').href===import.meta.url) {
  const app=await serve({port:Number(process.env.PORT||4173),dist:process.argv.includes('--dist')});
  console.log('Dispatch is open at '+app.origin);
}
