// Scene coordinates use the original 1942 × 809 illustration.
// Each decorative layer moves as one surface with its own depth and pivot.
const region = document.querySelector('.hero');
const poster = region.querySelector('.scene');
const lights = region.querySelector('.lights');
const atlas=[
  ["sky",550,0,1392,334],
  ["ridge",550,166,1392,270],
  ["kingdom",550,25,1392,784],
  ["boughs",0,0,1290,809],
  ["pines",1490,250,452,559],
  ["bluff",580,545,780,264]
];
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const div = name => { const node=document.createElement('div');node.className=name;return node; };
const display=div('landscape');
const world=div('world');
display.setAttribute('aria-hidden','true');
display.append(world);
const elements={}, planes=[];
const place=(node,x,y,w,h)=>{
  Object.assign(node.style,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  return node;
};
function group(z,zoom,cx,cy,parts){
  const sheet=div('plane');
  sheet.style.transformOrigin=cx+'px '+cy+'px';
  for(const node of parts) sheet.append(node);
  planes.push({sheet,z,zoom});
  world.append(sheet);
}
let air,cloth,glow,halo,loaded=false,clock=0,previous=0,frame=0;
let x=0,y=0,targetX=0,targetY=0,scroll=0,sy=0;
const paused=()=>lights.classList.contains('paused');
const active=()=>!region.classList.contains('resting')&&!paused();
function fit(){
  const width=poster.clientWidth,height=poster.clientHeight;
  const small=matchMedia('(max-width:700px)').matches;
  const ratio=Math.max(width/1942,height/809);
  const anchor=small ? .81 : matchMedia('(max-width:1050px)').matches ? .49 : .55;
  const dx=(width-1942*ratio)*anchor;
  const dy=(height-809*ratio)*(small ? .42 : 0);
  display.style.height=height+'px';
  world.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+ratio+')';
  if(loaded && active())paint();
}
function paint(){
  const t=clock;
  const drift=.16*Math.sin(.53*t)+.055*Math.sin(.98*t);
  const cameraX=(x*.89+drift)*37;
  const cameraY=(y*.76+.15*Math.sin(.62*t))*16;
  const push=1.6*Math.sin(.52*t)+sy*3.2;
  for(const {sheet,z,zoom} of planes){
    // Off-axis camera looking at a point in the far valley. Inverse depth
    // controls travel, with the highest disparity at the mouth of the cave.
    const k=z-.32, scale=zoom*700/(700-z*push);
    const tx=-cameraX*k, ty=-cameraY*k+sy*(17-25*z);
    sheet.style.transform='translate3d('+tx+'px,'+ty+'px,0) scale('+scale+')';
  }
  const breath=.5-.5*Math.cos(t*1.35);
  glow.style.opacity=.21+.44*breath;
  halo.style.opacity=.14+.25*breath;
  halo.style.transform='scale('+(1+.09*breath)+')';
  cloth.draw(t); air.draw(t);
}
function animate(now){
  // Limit camera work on high-refresh displays. Cloth and water update at 30 Hz.
  if(previous && now-previous<15){frame=requestAnimationFrame(animate);return;}
  const dt=previous?Math.min(.055,(now-previous)/1000):0;
  previous=now;
  clock+=dt;
  const decay=1-Math.exp(-dt*5.2);
  x+=(targetX-x)*decay;
  y+=(targetY-y)*decay;
  sy+=(scroll-sy)*(1-Math.exp(-dt*8));
  paint();
  frame=requestAnimationFrame(animate);
}
function run(){
  if(!loaded)return;
  if(active() && !frame)frame=requestAnimationFrame(animate);
  if(!active() && frame){cancelAnimationFrame(frame);frame=0;previous=0;}
}
async function texture(path){
  const img=new Image();
  img.fetchPriority='low';
  img.src='layers/'+path;
  await img.decode();
  return img;
}
async function start(){
  try{
    const suffix=matchMedia('(max-width:700px)').matches?'-sm.avif':'.avif';
    const [silk,ranger,mist,stencil,veil,...tiles]=await Promise.all([
      texture('silk.webp'),texture('ranger.webp'),texture('mist.webp'),
      texture('river.webp'),texture('forest.webp'),
      ...atlas.map(([name])=>texture(name+suffix))
    ]);
    atlas.forEach(([name,x,y,w,h],i)=>{
      const tile=place(div('tile'),x,y,w,h);
      tile.style.backgroundImage='url("'+tiles[i].src+'")';
      elements[name]=tile;
    });
    // Share startup with input and rendering, even on a warm cache.
    await nextFrame();
    cloth=windCloth(silk,ranger);
    place(cloth.panel,990,378,278,222);
    glow=place(div('moonlight'),1335,-112,532,532);
    halo=place(div('corona'),1265,-182,672,672);
    await nextFrame();
    air=atmosphere(mist,stencil,veil);
    await nextFrame();
    if(!active())await new Promise(resolve=>{
      const resume=new MutationObserver(()=>{if(active()){resume.disconnect();resolve();}});
      for(const target of [lights,region])resume.observe(target,{attributes:true,attributeFilter:['class']});
    });
    group(.08,1.016,1000,325,[elements.sky,halo,glow]);
    group(.245,1.016,1000,335,[elements.ridge]);
    group(.45,1.016,1000,375,[elements.kingdom,...air.valley]);
    group(.97,1,1200,589,[elements.bluff,cloth.panel,air.sparks]);
    group(1.34,1.075,764,344,[elements.boughs]);
    group(1.52,1.09,1430,565,[elements.pines]);
    region.insertBefore(display,lights);
    loaded=true;
    fit();
    await nextFrame();
    display.classList.add('ready');
    run();
  }catch(error){
    loaded=false;
    display.remove();
    console.warn('Keeping the static scene.',error);
  }
}
region.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||!active())return;
  const rect=region.getBoundingClientRect();
  targetX=Math.max(-1,Math.min(1,2*(e.clientX-rect.left)/rect.width-1));
  targetY=Math.max(-1,Math.min(1,2*(e.clientY-rect.top)/rect.height-1));
},{passive:true});
region.addEventListener('pointerleave',()=>{targetX=targetY=0;});
function readScroll(){scroll=Math.min(1,Math.max(0,window.scrollY/region.offsetHeight));}
window.addEventListener('scroll',readScroll,{passive:true});
new ResizeObserver(fit).observe(poster);
const state=new MutationObserver(run);
for(const target of [lights,region])state.observe(target,{attributes:true,attributeFilter:['class']});
readScroll();
start();

// The silk is a small textured sail. The fixed edge is sewn to the collar.
// Each strip has a different rest length and reacts to a travelling gust.
function windCloth(image, ranger) {
  const panel = document.createElement('canvas');
  panel.width=278; panel.height=222;
  const W=202, H=156;
  const ctx = panel.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image, 0, 0);
  const texture = ctx.getImageData(0,0,160,100).data;
  for(let i=0;i<texture.length;i+=4){
    const alpha=texture[i+3]/255;
    for(let k=0;k<3;k++) texture[i+k]*=alpha;
  }
  ctx.clearRect(0,0,W,H);
  const output = ctx.createImageData(W,H), pixels = output.data;
  const nx = 41, ny = 11;
  const mesh = Array.from({length:nx*ny},(_,i) => ({
    u:160-(i%nx)*4, v:Math.floor(i/nx)*10, y:0, z:0, vy:0, vz:0,
    X:0,Y:0,shade:1
  }));
  function solve(t,dt) {
    const gust = .84+.17*Math.sin(1.72*t+.4)+.09*Math.sin(3.2*t);
    for(let j=0;j<ny;j++){
      const cross=j/10-.5;
      for(let i=4;i<nx;i++){
        const n=j*nx+i, p=mesh[n], prev=mesh[n-1];
        const s=Math.max(0,(i-3)/37), f=s*s*(3-2*s);
        const fringe=Math.max(0,(s-.42)/.58);
        const branch=Math.tanh((p.v-53)*.165)*fringe;
        const phase=5.1*t-7.5*s+.5*Math.sin(1.9*t)-cross*.58-branch*.78;
        const pressure=Math.sin(phase)+.22*Math.sin(phase*1.72+1.6)+.12*Math.sin(phase*2.7+.3);
        const lift=f*(13.6*pressure*gust - 4.6*gust + 2.8 + 4*branch*Math.sin(7.5*t-8*s));
        const billow=f*(9*Math.cos(phase)*gust+6*cross*Math.sin(phase+.7));
        const a=mesh[j>0?n-nx:n],b=mesh[j+1<ny?n+nx:n];
        const next=mesh[i+1<nx?n+1:n];
        // Damped motion normal to the cloth, with tension along and across the grain.
        p.vy += dt*(215*(lift-p.y)+750*(prev.y+next.y-2*p.y)+62*(a.y+b.y-2*p.y)-19*p.vy);
        p.vz += dt*(185*(billow-p.z)+560*(prev.z+next.z-2*p.z)+90*(a.z+b.z-2*p.z)-16*p.vz);
        p.y += dt*p.vy;
        p.z += dt*p.vz;
      }
    }
  }
  function project() {
    for(let j=0;j<ny;j++){
      let x=178;
      for(let i=0;i<nx;i++){
        const p=mesh[j*nx+i], q=i?mesh[j*nx+i-1]:p;
        const dy=p.y-q.y,dz=p.z-q.z;
        // Project a fixed-length strand into the view. Wind pulls the free edge in.
        if(i)x-=Math.sqrt(Math.max(8,16-.55*dy*dy-.65*dz*dz));
        const perspective=650/(650-p.z);
        p.X=178+(x-178)*perspective;
        p.Y=78+(p.v-50+p.y)*perspective;
        p.shade=1+Math.min(.13,Math.max(-.12,dz*.061));
      }
    }
  }
  // Rasterize the small mesh locally, keeping the sprite's cutout edges and shaded folds.
  function triangle(a,b,c) {
    const ax=a.X,ay=a.Y, bx=b.X-ax,by=b.Y-ay,cx=c.X-ax,cy=c.Y-ay;
    const det=bx*cy-cx*by;
    if(Math.abs(det)<.001)return;
    const x0=Math.max(0,Math.floor(Math.min(ax,b.X,c.X))),x1=Math.min(W,Math.ceil(Math.max(ax,b.X,c.X)));
    const y0=Math.max(0,Math.floor(Math.min(ay,b.Y,c.Y))),y1=Math.min(H,Math.ceil(Math.max(ay,b.Y,c.Y)));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-ax,dy=y+.5-ay;
      const B=(dx*cy-dy*cx)/det,C=(dy*bx-dx*by)/det,A=1-B-C;
      if(Math.min(A,B,C)<-.000001)continue;
      const u=Math.min(158.9999,Math.max(0,A*a.u+B*b.u+C*c.u-.5));
      const v=Math.min(98.9999,Math.max(0,A*a.v+B*b.v+C*c.v-.5));
      const m=Math.floor(u),n=Math.floor(v),fx=u-m,fy=v-n;
      const k=(n*160+m)*4,dst=(y*W+x)*4;
      const f00=(1-fx)*(1-fy),f10=fx*(1-fy),f01=(1-fx)*fy,f11=fx*fy;
      const alpha=texture[k+3]*f00+texture[k+7]*f10+texture[k+643]*f01+texture[k+647]*f11;
      if(alpha<1)continue;
      const light=(a.shade*A+b.shade*B+c.shade*C)*255/alpha;
      for(let j=0;j<3;j++){
        const l=k+j;
        pixels[dst+j]=light*(texture[l]*f00+texture[l+4]*f10+texture[l+640]*f01+texture[l+644]*f11);
      }
      pixels[dst+3]=alpha;
    }
  }
  let simulated=0,painted=-1;
  function draw(time){
    if(time-painted<.032)return;
    while(simulated+1/100<=time)solve(simulated+=1/100,1/100);
    project();
    pixels.fill(0);
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const n=j*nx+i;
      triangle(mesh[n],mesh[n+1],mesh[n+nx]);
      triangle(mesh[n+1],mesh[n+nx+1],mesh[n+nx]);
    }
    // Use a single pixel grid through the seam. The last three columns of
    // mesh cells sit under the opaque edge of the original shoulder.
    ctx.clearRect(0,0,panel.width,panel.height);
    ctx.putImageData(output,0,14);
    ctx.drawImage(ranger,150,0);
    painted=time;
  }
  return {panel,draw};
}

function atmosphere(bank,stencil,veil){
  let seed=503;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI,floor,pow}=Math;
  const fract=x=>x-floor(x);
  const unit=x=>Math.min(1,Math.max(0,x));
  function buf(w,h){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d');
  }
  function layer(x,y,w,h,scale=1){
    const c=buf(Math.ceil(w/scale),Math.ceil(h/scale));
    place(c.canvas,x,y,w,h);
    c.scale(1/scale,1/scale);
    c.translate(-x,-y);
    return c;
  }
  function aura(color){
    const c=buf(96,96),g=c.createRadialGradient(48,48,0,48,48,48);
    for(const [x,a] of [[0,1],[.09,.84],[.23,.54],[.48,.21],[.72,.068],[1,0]])g.addColorStop(x,'rgba('+color+','+a+')');
    c.fillStyle=g;c.fillRect(0,0,96,96);return c.canvas;
  }
  const gold=aura('255,166,45'), mist=aura('191,255,255'),warm=aura('255,223,105');
  function haloAt(c,img,x,y,r,a){
    c.globalAlpha=unit(a);c.drawImage(img,x-r,y-r,r*2,r*2);
  }
  function sparkle(c,x,y,k,hue='#fff4a8',size=1){
    if(k<.01)return;
    const r=(2.2+5.6*k)*size;
    haloAt(c,gold,x,y,17*size,.75*k);
    haloAt(c,warm,x,y,6*size,.96*k);
    c.globalAlpha=k;
    c.fillStyle=hue;
    x=Math.round(x);y=Math.round(y);
    c.fillRect(x-1,y-1,3,3);
    c.fillRect(x-r,y,r*2+1,1);
    c.fillRect(x,y-r*1.22,1,r*2.44+1);
    if(k>.76){c.fillRect(x-2,y-1,5,3);c.fillRect(x-1,y-2,3,5)}
  }
  const sparks=layer(555,487,820,322);
  const stones=[[642,696],[676,674],[797,683],[830,712],[843,622],[867,658],[897,684],[941,719],[950,692],[959,749],[1100,754],[1178,781],[884,622],[824,639],[840,686],[924,737],[1155,580],[1303,565],[1212,572]];
  const embers=Array.from({length:34},(_,i)=>({x:615+rand()*658,y:586+rand()*181,p:rand()*8,r:rand()*1.3+.68,cycle:4+rand()*7}));
  function fireflies(t){
    const c=sparks;
    c.clearRect(555,487,820,322);c.globalCompositeOperation='lighter';
    stones.forEach(([x,y],i)=>{
      const f=pow(.5+.5*cos(t*(1.9+i%5*.26)+i*4.21),6);
      sparkle(c,x,y,.12+.84*f,'#fff6b8',.8+.15*(i%3));
    });
    for(const {x,y,p,r,cycle} of embers){
      const f=fract(t/cycle+p),a=sin(PI*f);
      const sx=x-42*f+12*sin(t*.74+p),sy=y-81*f+6*sin(1.7*t+p);
      const k=a*(.45+.53*pow(.5+.5*sin(p*2+t*3.1),3));
      haloAt(c,gold,sx,sy,7*r,k*.78);
      c.fillStyle='#ffdc78';c.globalAlpha=k;
      c.fillRect(Math.round(sx),Math.round(sy),r,r);
      if(k>.7)sparkle(c,sx,sy,(k-.7)*3,'#ffec9c',.55);
    }
  }

  // Window positions sampled from the full-size artwork before compression.
  const town=layer(1290,84,565,425);
  const windows=[
    [328,38],[328,50],[328,84],[312,86],[327,100],[276,109],[373,111],[326,120],[304,124],
    [295,126],[313,126],[352,132],[324,139],[361,144],[348,147],[310,148],[322,149],[331,149],
    [298,150],[247,152],[285,154],[360,154],[371,155],[342,157],[310,158],[354,164],[363,165],
    [372,165],[210,166],[297,166],[269,169],[269,181],[327,182],[286,184],[413,186],[255,187],
    [275,191],[225,193],[234,193],[148,196],[266,201],[257,207],[277,207],[248,209],[148,211],
    [454,212],[295,214],[280,217],[325,217],[208,219],[381,220],[292,224],[301,224],[242,225],
    [227,227],[148,228],[392,230],[458,230],[217,231],[374,231],[299,234],[477,236],[168,240],
    [207,240],[384,240],[393,240],[198,241],[373,241],[188,242],[476,246],[382,250],[187,252],
    [256,257],[231,262],[165,263],[141,267],[199,268],[182,269],[208,269],[217,269],[75,270],
    [436,270],[120,271],[150,272],[161,273],[170,273],[195,278],[114,293],[521,297],[492,300],
    [502,301],[537,302],[469,307],[492,310],[184,350],[495,353],[510,354],[523,354],[550,354],
    [402,355],[411,355],[383,360],[393,360],[429,361],[420,362],[438,363],[402,365],[411,365],
    [135,374],[120,377],[155,378],[360,381],[58,384],[34,388],[46,388],[70,388],[79,388],
    [103,393],[115,395],[10,404],[146,404],[307,417]
  ];
  const sites=windows.map(([x,y])=>({x,y,h:rand(),phase:rand()*PI*2,speed:1.55+rand()*2.9}));
  function lanterns(t){
    const c=town;c.clearRect(1290,84,565,425);
    c.globalCompositeOperation='source-over';
    for(const site of sites){
      const {x,y,h,phase,speed}=site;
      const light=.5+.3*sin(t*speed+phase)+.15*sin(t*speed*1.87+phase*3)+.05*sin(t*9+phase);
      const dim=pow(.5+.5*sin(t*.94+phase*7),8);
      const cx=x+1290,cy=y+86;
      const strength=unit(light*(1-dim*.92));
      c.globalAlpha=.52*dim;
      c.fillStyle='#24345a';c.fillRect(cx-1.6,cy-3,3.2,6);
      haloAt(c,gold,cx,cy,10+h*10,.68*strength);
      haloAt(c,warm,cx,cy,5,.9*strength);
      c.fillStyle='#fff7bf';c.globalAlpha=strength;c.fillRect(cx-1,cy-2,2,h*3+2);
    }
    const glow=.48+.14*sin(t*1.6)+.06*sin(t*3.2);
    haloAt(c,gold,1676,332,42,glow);
    haloAt(c,warm,1676,334,17,.4+glow*.7);
  }

  // Different ribbons accelerate over each lip, then dissolve into spray.
  const water=layer(1380,347,380,462);
  const falls=[
    [1598,361,1590,386,5],[1612,361,1603,389,17],[1632,361,1620,387,11],
    [1519,392,1511,495,10],[1557,390,1547,499,9],[1570,390,1561,501,13],
    [1585,390,1576,497,8],[1624,391,1606,467,4],
    [1463,516,1468,552,6],[1484,520,1488,558,12],[1523,521,1519,557,14]
  ];
  const streams=[];
  for(const [x,y,ex,ey,width] of falls){
    for(let i=0;i<width*1.4;i++){
      const lateral=rand()-.5;
      streams.push({x:x+lateral*width,y,ex:ex+lateral*width*1.1,ey,
        speed:(.83+rand()*.32)*Math.sqrt(100/(ey-y)),f:rand(),w:.5+rand()*1.6,
        l:.034+rand()*.17,p:rand()*7});
    }
  }
  const spray=Array.from({length:75},()=>({u:rand(),v:rand(),speed:.46+rand()*.85,p:rand()}));
  const river=[[1460,568,4],[1507,576,5],[1569,590,7],[1555,606,6],[1638,637,10],[1574,659,12],[1488,688,11],[1551,711,15],[1618,742,18],[1545,770,21],[1493,807,29]];
  function along(t){
    const n=Math.min(river.length-2,floor(t)),f=t-n;
    const a=river[Math.max(n-1,0)],b=river[n],c=river[n+1],d=river[Math.min(river.length-1,n+2)];
    return b.map((v,i)=>v+.5*f*(c[i]-a[i]+f*(2*a[i]-5*v+4*c[i]-d[i]+f*(3*(v-c[i])+d[i]-a[i]))));
  }
  // Restrict reflections to the cool luminous pixels of the meandering river.
  const ripples=buf(380,250);
  function current(t){
    const c=water;c.clearRect(1380,347,380,462);
    for(const {x,y,ex,ey,speed,f,w,l,p} of streams){
      const u=fract(t*speed+f),d=u*(.32+.68*u),x0=x+(ex-x)*(1-pow(1-u,3))+.65*sin(17*d+p+t*3);
      c.globalAlpha=(.28+.45*pow(sin(p+t*.9),2))*sin(PI*u);
      c.fillStyle=p>4.6?'#259ec0':'#edffff';
      c.fillRect(Math.round(x0),Math.round(y+d*(ey-y)),w,Math.min((ey-y)*(1-d),l*(ey-y)*(.53+u)));
    }
    for(const [x,y,ex,ey,w] of falls){
      c.globalAlpha=.45+.21*sin(x+t*5);c.fillStyle='#e2ffff';
      c.fillRect(x-w*.5-2,y,w+4,1.3);
      haloAt(c,mist,ex,ey,w+9,.34+.14*sin(t*4+x));
    }
    spray.forEach(({u,v,speed,p},i)=>{
      const f=fract(t*speed+p), low=i%3===0;
      const x=(low?1495:1551)+(u-.5)*(low?79:109)+14*(u-.5)*f;
      const y=(low?559:501)-v*9-Math.sin(f*PI)*v*13;
      haloAt(c,mist,x,y,5+f*10,.31*sin(PI*f));
      c.globalAlpha=.61*sin(f*PI);c.fillStyle='#edffff';c.fillRect(x,y,1.3,1.55);
    });
    const rr=ripples;
    rr.clearRect(0,0,380,250);
    rr.globalCompositeOperation='source-over';
    for(let i=0;i<115;i++){
      const [x,y,w]=along(fract(i*.618034+t*.046)*10);
      const k=sin(i*17.64+t*2.9);
      rr.fillStyle=i%4===0?'#089cc5':'#eeffff';
      rr.globalAlpha=.32+.42*pow(k,4);
      rr.fillRect(x-1380+sin(i*4.13)*w*1.05,y-559+cos(i*6.8)*w*.78,3+w*(.48+.38*k),i%4?1.3:2.1);
      if(i%8===0&&k>.6)sparkle(rr,x-1380,y-559,(k-.6)*2.5,'white',.54);
    }
    rr.globalCompositeOperation='destination-in';rr.globalAlpha=1;
    rr.drawImage(stencil,0,0,380,250);
    c.globalAlpha=1;c.drawImage(rr.canvas,1380,559);
  }

  // Tileable value noise, stretched by the wind and occluded along each tree line.
  const fog=layer(640,265,1270,460,2);
  const stripe=buf(600,120);
  const banks=[
    [715,360,540,93,.13,7],[814,393,496,82,-.10,10],
    [894,479,536,100,.21,16],[955,512,379,85,.22,10],
    [706,538,564,120,.28,18],[1170,526,345,82,.10,12],
    [1420,536,497,78,-.13,11],[1260,627,468,94,.14,18]
  ];
  const edges=banks.map(([,,w])=>{
    const edge=stripe.createLinearGradient(0,0,w,0);
    edge.addColorStop(0,'transparent');edge.addColorStop(.21,'white');
    edge.addColorStop(.79,'white');edge.addColorStop(1,'transparent');
    return edge;
  });
  function forests(t){
    const c=fog;c.clearRect(640,265,1270,460);
    c.globalCompositeOperation='source-over';
    banks.forEach(([x,y,w,h,slant,speed],i)=>{
      c.save();c.translate(x,y+3*sin(.56*t+i));c.transform(1,slant,0,1,0,0);
      c.globalAlpha=.34+.075*sin(i+.68*t);
      const offset=(i*87+speed*t)%512;
      stripe.clearRect(0,0,600,120);
      stripe.globalCompositeOperation='source-over';
      for(let j=0;j<3;j++)stripe.drawImage(bank,512*j-offset,0);
      stripe.globalCompositeOperation='destination-in';
      stripe.fillStyle=edges[i];stripe.fillRect(0,0,w,96);
      c.drawImage(stripe.canvas,0,0,w,96,0,-h/2,w,h);
      c.restore();
    });
    c.globalCompositeOperation='destination-in';c.globalAlpha=1;
    c.drawImage(veil,640,265,1270,460);
  }
  let last=-1,weather=-1;
  return {valley:[fog.canvas,town.canvas,water.canvas],sparks:sparks.canvas,
    draw(t){
      if(t-last>=.032){fireflies(t);lanterns(t);current(t);last=t;}
      if(t-weather>=.062){forests(t);weather=t;}
    }};
}
