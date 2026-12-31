// The only document this company has ever filed correctly. Drawn on a canvas
// so the player and the training portal hand out the same piece of paper.
const W=1600,H=1130;
const ink='#1b1c20',red='#c51f36',gold='#c08a12';

async function fonts() {
  await Promise.all(['400 40px Anton','500 20px Plex','700 30px Archivo','italic 900 40px Barlow'].map(f=>document.fonts?.load(f)));
}
function fit(b,value,font,size,width) {
  do {b.font=font.replace('#',size);size-=2} while(b.measureText(value).width>width&&size>18);
}
function spaced(b,value,x,y,gap) {
  if('letterSpacing' in b){b.letterSpacing=gap+'px';b.fillText(value,x,y);b.letterSpacing='0px'}
  else b.fillText(value,x,y);
}
export const serial=s=>{
  let h=2166136261;
  for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);
  return 'FU-'+(h>>>0).toString(36).toUpperCase().padStart(7,'0');
};

export async function certificate(canvas,{name='New Hire',rank='Temporary Warehouse Associate',company='Liability Logistics',line='Completed 0 hours of a 0-hour course.',date=new Date()}={}) {
  await fonts();
  canvas.width=W;canvas.height=H;
  const b=canvas.getContext('2d');
  const id=serial(name+rank);
  b.fillStyle='#f7f0dd';b.fillRect(0,0,W,H);
  // Guilloche: overlapping ellipses, the traditional sign of a serious paper.
  b.save();b.translate(W/2,H/2+20);b.strokeStyle='rgba(192,138,18,.15)';b.lineWidth=1.4;
  for(let i=0;i<48;i++){b.rotate(Math.PI/24);b.beginPath();b.ellipse(0,0,390,128,0,0,Math.PI*2);b.stroke()}
  b.restore();
  // Hazard border with a paper margin.
  b.save();b.beginPath();b.rect(28,28,W-56,H-56);b.rect(62,62,W-124,H-124);b.clip('evenodd');
  b.fillStyle='#ffc323';b.fillRect(0,0,W,H);b.fillStyle=ink;
  for(let x=-H;x<W+H;x+=68){b.beginPath();b.moveTo(x,H);b.lineTo(x+34,H);b.lineTo(x+34+H*.55,0);b.lineTo(x+H*.55,0);b.fill()}
  b.restore();
  b.strokeStyle=ink;b.lineWidth=3;b.strokeRect(76,76,W-152,H-152);
  b.textAlign='center';b.fillStyle=ink;
  b.font='500 23px Plex, monospace';spaced(b,(company+' / Office of retroactive training').toUpperCase(),W/2,146,3);
  b.font='400 104px Anton, sans-serif';b.fillText('CERTIFICATE-ISH',W/2,274);
  b.fillStyle=red;b.font='italic 900 44px Barlow, sans-serif';b.fillText('OF FORKLIFT OPERATION',W/2,332);
  b.fillStyle=ink;b.font='600 27px Archivo, sans-serif';b.fillText('This document neither confirms nor denies that',W/2,418);
  fit(b,name,'400 #px Anton, sans-serif',104,W-420);b.fillText(name,W/2,540);
  b.fillStyle=gold;b.fillRect(W/2-420,566,840,5);
  b.fillStyle=ink;b.font='600 27px Archivo, sans-serif';b.fillText('has been observed near a forklift and is hereby recognized as',W/2,626);
  b.fillStyle=red;fit(b,rank.toUpperCase(),'400 #px Anton, sans-serif',66,W-380);b.fillText(rank.toUpperCase(),W/2,706);
  b.fillStyle='#4a4a4c';b.font='600 24px Archivo, sans-serif';b.fillText(line,W/2,760);
  // Signatures. The supervisor is still on lunch.
  const sign=(x,who,title,draw)=>{
    b.save();b.translate(x,914);b.strokeStyle='#22366f';b.lineWidth=4;b.lineCap=b.lineJoin='round';draw(b);b.restore();
    b.strokeStyle=ink;b.lineWidth=2;b.beginPath();b.moveTo(x-185,930);b.lineTo(x+185,930);b.stroke();
    b.fillStyle=ink;b.font='800 21px Archivo, sans-serif';b.fillText(who,x,962);
    b.font='500 17px Plex, monospace';b.fillStyle='#55565a';b.fillText(title,x,988);
  };
  sign(372,'Mara Bell','Supervisor (on lunch)',c=>{
    c.beginPath();c.moveTo(-120,0);c.bezierCurveTo(-90,-105,-70,-70,-66,-6);c.bezierCurveTo(-50,-110,-24,-80,-16,-6);
    c.bezierCurveTo(4,-50,30,-52,28,-16);c.bezierCurveTo(26,8,52,-6,66,-34);c.bezierCurveTo(74,4,96,-12,146,-26);c.stroke();
  });
  sign(W-372,'June Ledger','Accounts, still counting',c=>{
    c.beginPath();c.moveTo(-90,-74);c.bezierCurveTo(-60,-84,-46,-60,-62,-10);c.bezierCurveTo(-76,26,-130,10,-104,-8);
    c.moveTo(-34,-22);c.bezierCurveTo(-30,8,-6,2,2,-24);c.bezierCurveTo(2,14,28,-28,36,-20);c.bezierCurveTo(40,4,62,-10,74,-30);
    c.bezierCurveTo(60,-46,54,4,84,-8);c.lineTo(150,-20);c.stroke();
  });
  // Seal.
  b.save();b.translate(W/2,898);
  b.fillStyle=red;b.beginPath();
  for(let i=0;i<=48;i++){const r=i%2?92:103,a=i*Math.PI/24;b.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
  b.fill();b.strokeStyle='#f7f0dd';b.lineWidth=3;b.beginPath();b.arc(0,0,78,0,Math.PI*2);b.stroke();
  b.rotate(-.13);b.fillStyle='#ffc323';b.font='400 66px Anton, sans-serif';b.fillText('FU',0,14);
  b.fillStyle='#fff';b.font='500 14px Plex, monospace';b.fillText('NOT A LICENSE',0,42);
  b.restore();
  b.fillStyle='#55565a';b.font='500 16px Plex, monospace';b.textAlign='left';b.fillText('No. '+id,104,1034);
  b.textAlign='right';b.fillText(date.toISOString().slice(0,10)+' / Void near forklifts',W-104,1034);
  b.textAlign='center';b.fillText('A joke. Real forklifts require real training.',W/2,1034);
  return id;
}
