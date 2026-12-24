// Run the pinned Blood toolchain from any host. Windows goes through WSL.
// Usage: node tools/blood.mjs build | test [package...] | check
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
export function blood(...args) {
  const [exe,...rest]=[...(process.platform==='win32'?['wsl.exe','--exec']:[]),'bash','tools/blood.sh',...args];
  const r=spawnSync(exe,rest,{cwd:root,stdio:'inherit',windowsHide:true});
  if(r.error)throw r.error;
  if(r.status)process.exit(r.status);
}
if(pathToFileURL(process.argv[1]??'').href===import.meta.url)blood(...process.argv.slice(2));
