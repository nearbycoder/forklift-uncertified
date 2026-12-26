const icons={
  play:'M6 3v18l15-9z',pause:'M6 4h4v16H6zm8 0h4v16h-4z',menu:'M3 5h18M3 12h18M3 19h18',
  arrow:'M3 12h17m-7-7 7 7-7 7',back:'M21 12H4m7-7-7 7 7 7',up:'M12 21V4m-7 7 7-7 7 7',down:'M12 3v17m-7-7 7 7 7-7',
  next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',x:'M5 5l14 14M19 5 5 19',plus:'M3 12h18M12 3v18',minus:'M3 12h18',
  check:'M3 12l6 6L21 5',checklist:'M5 4H3v18h18V4h-3M8 2h8v5H8zM7 14l3 3 7-7',
  box:'M3 7 12 2l9 5v11l-9 4-9-4zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  warning:'M12 2 1 21h22L12 2zM12 9v5m0 3v.4',target:'M22 12a10 10 0 1 1-10-10m5 10a5 5 0 1 1-5-5m0 5 9-9m-4 0h4v4',
  camera:'M3 6h4l2-3h6l2 3h4v14H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',film:'M2 5h13v14H2zM15 10l7-4v12l-7-4',
  xr:'M3 5h18l2 12-2 2h-5l-3-4h-2l-3 4H3l-2-2zM8 11H5m14 0h-3',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 4q7 8 0 16',mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  wheel:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M2 11h20M12 22v-8M9 11a3 3 0 0 0 6 0',
  forklift:'M1 16V9h4l1-6h7l3 7v6h-4m-6 0h4m8-15v15h5M9 4v6h7M6 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m10 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  gear:'M4 5h16M4 12h16M4 19h16M8 2v6m8 1v6m-6 1v6',clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 3',
  trophy:'M7 2h10v7c0 9-10 9-10 0zM7 5H2q0 7 6 7m9-7h5q0 7-6 7m-4 3v6m-5 0h10',
  briefcase:'M3 6h18v14H3zM8 6V3h8v3M3 11q9 4 18 0m-9 0v4',calendar:'M3 5h18v16H3zM3 10h18M8 2v6m8-6v6M7 14h3m4 0h3M7 17h3',
  tower:'M4 16h16v5H4zM2 11h16v5H2zM6 6h16v5H6zM4 1h16v5H4z',diamond:'M2 9l5-6h10l5 6-10 12zM2 9h20M7 9l5-6 5 6-5 12z',
  moon:'M20 15A9 9 0 0 1 9 4a9.6 9.6 0 1 0 11 11z',burst:'M10 7l5-6v7l7-2-5 7 5 6-8-2-4 6-1-7-8 2 5-6-4-7z',
  crew:'M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-3q0-5 7-5t7 5v3m0-18q6 2 1 8m1 3q5 0 4 7',
  shield:'M12 2q3 3 9 3v6c0 6-5 9-9 11-4-2-9-5-9-11V5q6 0 9-3zM8 12l3 3 5-6',
  certificate:'M12 2l2 2h3v3l2 2-2 3v3h-3l-2 2-2-2H7v-3L5 9l2-2V4h3zM7 15l-2 7 5-2 2 2 2-2 5 2-2-7M10 9l2 2 3-4',
  user:'M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 22v-3c0-7 18-7 18 0v3',
  external:'M13 3h8v8m0-8L10 14m0-10H3v17h17v-7',fullscreen:'M3 9V3h6m6 0h6v6M9 21H3v-6m18 0v6h-6',
  rotate:'M3 5v6h6M3 10a9 9 0 1 1 1 7',replay:'M3 4v7h7M3 10a9 9 0 1 1 1 7m6-8v7l6-3.5z',
  clean:'M3 19l5-8 7 5-5 6H3zM12 13 20 2M5 18l3 2',map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
  warehouse:'M2 21V7l10-5 10 5v14h-4V10H6v11zM6 14h12M6 18h12',lock:'M4 10h16v12H4zM7 10V7a5 5 0 0 1 10 0v3m-5 5v2',
  horn:'M3 9h5l11-5v16L8 15H3zM8 15l2 6H6l-1-6m17-5v4',light:'M13 5a7 7 0 1 1 0 14V5zM2 8h7m-8 4h8m-7 4h7',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3v.3',
  download:'M12 2v14m-6-6 6 6 6-6M3 16v5h18v-5',store:'M4 12v10h16V12M3 2h18l1 9H2zM9 22v-6h6v6',
  swap:'M2 7h19l-4-4m4 14H2l4 4',edit:'M4 16 17 3l4 4L8 20l-6 2zM14 6l4 4',tag:'M2 3h11l9 10-9 9L2 11zM7 7h1',
  link:'M8 8 4 12a5 5 0 0 0 7 7l4-4m-6-6 4-4a5 5 0 1 1 7 7l-4 4m-8 0 8-8',
  stop:'M5 5h14v14H5z',skip:'M6 4v16l11-8zM19 4v16',
};
export const shape=name=>icons[name]||icons.box;
export const icon=(name,size=20)=>'<svg aria-hidden="true" class="icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(['play','stop','pause'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="'+(icons[name]||icons.box)+'"/></svg>';
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const $=(query,root=document)=>root.querySelector(query);
export const $$=(query,root=document)=>Array.from(root.querySelectorAll(query));
export const pad=n=>String(n).padStart(2,'0');
export const timecode=t=>pad(Math.floor(Math.max(t,0)/60))+':'+pad(Math.max(0,Math.floor(t))%60);
export const repository='https://github.com/nearbycoder/forklift-uncertified';
export function text(node,value) {
  const v=String(value);
  if(node.textContent!==v)node.textContent=v;
}
export function label(key,title,shape,shortcut=''){
  const hint=escape(title+(shortcut?' ('+shortcut+')':''));
  return '<button class="square" data-action="'+key+'" aria-label="'+hint+'" title="'+hint+'">'+icon(shape)+'</button>';
}
export const act=(key,name,shape='',style='secondary',extra='')=>'<button type="button" class="btn '+style+'" data-action="'+key+'" '+extra+'>'+(shape?icon(shape,18):'')+escape(name)+'</button>';
export const change=(k,v)=>{if(k.value!==v)k.value=v};
export const safeFilename=s=>s.replace(/[^a-z0-9-]+/gi,'-').slice(0,77);
