// One map covers the HUD and the sandbox pick surface. It reads the live
// body manifest, so a knocked-over rack disappears on the same frame.
const palette=['','#c39c6f','#b8c2c8','#6a8394','#efad30','#dfe5e6','#687380','#d84353','#d18740','#639eed','#54bfbb','#ff4e5d','#dc81db','#fafafa','#ffcb28','#fcc22c','#8892a4','#ca333e'];
const sizes=[[1,1],[1.44,1.2],[.8,.8],[3,1.45],[.3,.3],[3.34,4],[3.2,.64],[1.2,1],[4,1.56],[3.55,2.32],[3.8,1.95],[6,.3],[.25,.25],[.36,.36],[.79,.35],[1.85,1.85],[3,4],[1.92,1.62]];
export function mapPoint(canvas,event) {
  const r=canvas.getBoundingClientRect(),h=r.height,w=r.width;
  const f=Math.min(w/32,h/44);
  return {x:Math.max(-12.2,Math.min(12.2,(event.clientX-r.left-w*.5)/f)),z:Math.max(-17.5,Math.min(17.5,(event.clientY-r.top-h*.5)/f))};
}
export function drawMap(canvas,sim,cursor=null) {
  const s=sim.state,b=canvas.getContext('2d');
  const w=canvas.width,h=canvas.height,a=Math.min(w/32,h/44);
  b.resetTransform();b.clearRect(0,0,w,h);b.translate(w*.5,h*.5);b.scale(a,a);
  b.fillStyle='#11181e';b.fillRect(-14,-20,28,40);
  b.strokeStyle='#3f4b53';b.lineWidth=.22;b.strokeRect(-14,-20,28,40);
  b.strokeStyle='#303941';b.lineWidth=.08;b.beginPath();
  for(let x=-12;x<=12;x+=2){b.moveTo(x,-20);b.lineTo(x,20)}
  for(let z=-18;z<=18;z+=2){b.moveTo(-14,z);b.lineTo(14,z)}
  b.stroke();
  for(let i=0;i<3;i++){
    b.fillStyle='#ccd4d9';b.fillRect(-10+8*i,-20,4,.42);
  }
  sim.map((kind,x,z,yaw)=>{
    const size=sizes[kind];if(!size)return;
    b.save();b.translate(x,z);b.rotate(-yaw);
    b.fillStyle=palette[kind];
    b.fillRect(-size[0]*.5,kind===5?-4:-size[1]*.5,size[0],size[1]);b.restore();
  });
  const pin=(x,z,color)=>{
    b.strokeStyle=color;b.lineWidth=.35;b.strokeRect(x-1.3,z-1.18,2.6,2.36);
    b.fillStyle=color;b.fillRect(x-.65,z-.55,1.3,1.1);
  };
  if((s.total>s.delivered||sim.options.mode===7)&&s.phase!==6) {
    if(s.total>s.delivered&&s.phase<=1)pin(s.px,s.pz,'#38eff3');
    pin(s.tx,s.tz,'#ffca26');
    b.strokeStyle='rgba(255,224,102,.8)';b.lineWidth=.21;b.setLineDash([.43,.52]);b.beginPath();b.moveTo(s.x,s.z);b.lineTo(s.ax,s.az);b.stroke();b.setLineDash([]);
  }
  if(sim.options.mode===11){
    b.fillStyle=s.driver?'#ffbd24':'#42e2f4';b.beginPath();b.arc(s.ox,s.oz,.91,0,Math.PI*2);b.fill();
  }
  b.save();b.translate(s.x,s.z);b.rotate(-s.yaw);b.fillStyle='#fff';b.strokeStyle='#03090c';b.lineWidth=.17;
  b.beginPath();b.moveTo(0,-1.79);b.lineTo(1.04,1.26);b.lineTo(0,.72);b.lineTo(-1.04,1.26);b.closePath();b.fill();b.stroke();b.restore();
  if(cursor){
    b.translate(cursor.x,cursor.z);b.rotate(-cursor.yaw);
    b.strokeStyle='#ff5065';b.fillStyle='#ff506576';b.lineWidth=.19;
    b.beginPath();b.rect(-.86,-.72,1.72,1.44);b.fill();b.stroke();
    b.beginPath();b.moveTo(0,2.5);b.lineTo(0,-2.5);b.moveTo(-2.5,0);b.lineTo(2.5,0);b.stroke();
  }
}
