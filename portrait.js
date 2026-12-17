(()=>{
const el=id=>document.getElementById(id), canvas=el('orb'),ctx=canvas.getContext('2d')
let yaw=.12,tilt=.19,points=[],current,drag
let zoom=1
const {sin,cos,PI}=Math
let shellPhase=0
const pearl=document.createElement('canvas')
pearl.width=800;pearl.height=650
const pc=pearl.getContext('2d'),film=pc.createImageData(800,650),depth=new Float32Array(800*650)
function nacre(a,b,d,e){
 const data=film.data
 data.fill(0);depth.fill(-Infinity)
 const N=216,M=86,mesh=[]
 for(let j=0;j<=M;j++){
  const v=j/M,row=[]
  for(let i=0;i<N;i++){
   const t=i*2*PI/N,u=t+.55*v,w=4*u+shellPhase+1.3*v
   const lip=Math.exp(-v*17),angle=.73+2.41*v+.19*sin(3*t+shellPhase)*lip
   const r=245*sin(angle)*(1+.087*cos(w)+.035*sin(7*u-v*5)) + 13*lip*cos(28*v)
   const x=r*cos(u),y=r*sin(u),z=181*cos(angle)+sin(angle)*(25*sin(w)+11*sin(6*u)+22*lip*sin(37*v))
   const Z=x*b+z*a,D=y*e+Z*d,k=zoom*1050/(1050-D)
   row.push([400+(x*a-z*b)*k,325+(y*d-Z*e)*k,D,x*a-z*b,y*d-Z*e])
  }
  mesh.push(row)
 }
 for(let j=0;j<=M;j++)for(let i=0;i<N;i++){
  const p=mesh[j][i],l=mesh[j][(i+N-1)%N],r=mesh[j][(i+1)%N],s=mesh[Math.max(0,j-1)][i],h=mesh[Math.min(M,j+1)][i]
  const X=r[3]-l[3],Y=r[4]-l[4],Z=r[2]-l[2],A=h[3]-s[3],B=h[4]-s[4],C=h[2]-s[2]
  let x=Y*C-Z*B,y=Z*A-X*C,z=X*B-Y*A
  const m=Math.hypot(x,y,z)||1;x/=m;y/=m;z/=m
  const f=1-Math.abs(z),v=j/M,t=2*PI*i/N
  const shine=Math.pow(Math.abs(.34*x+.54*y+.77*z),24)+.8*Math.pow(Math.abs(-.85*x-.35*y+.39*z),34)
  const rim=Math.exp(-j*.52),wave=10*f+4*v+2*sin(3*t+v*6)+.4*sin(v*88+t*2)
  const light=114+55*f+30*(-y)+115*shine+86*rim+6*sin(113*v+3*t)
  p.push(light+37+45*cos(wave),light+11+34*cos(wave+1.6),light+49+42*cos(wave+3.4),Math.min(245,65+126*f*f+128*shine+125*rim+28*Math.sin(v*14)**2))
 }
 function tri(p,q,r){
  const ax=q[0]-p[0],ay=q[1]-p[1],bx=r[0]-p[0],by=r[1]-p[1],det=ax*by-ay*bx
  if(Math.abs(det)<.001)return
  const xmax=Math.min(799,Math.max(p[0],q[0],r[0])),ymax=Math.min(649,Math.max(p[1],q[1],r[1]))
  for(let y=Math.max(0,Math.ceil(Math.min(p[1],q[1],r[1])));y<=ymax;y++)
  for(let x=Math.max(0,Math.ceil(Math.min(p[0],q[0],r[0])));x<=xmax;x++){
   const u=((x-p[0])*by-(y-p[1])*bx)/det,v=((y-p[1])*ax-(x-p[0])*ay)/det,w=1-u-v
   if(u<0||v<0||w<0)continue
   const k=x+y*800,D=p[2]*w+q[2]*u+r[2]*v
   if(D<depth[k])continue
   depth[k]=D
   for(let c=0;c<4;c++)data[k*4+c]=p[5+c]*w+q[5+c]*u+r[5+c]*v
   if(D<0)data[k*4+3]*=.37
  }
 }
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){
 const k=(i+1)%N,p=mesh[j],q=mesh[j+1]
 tri(p[i],p[k],q[i]);tri(q[i],p[k],q[k])
 }
 pc.putImageData(film,0,0)
 ctx.globalCompositeOperation='source-over'
 ctx.drawImage(pearl,0,0)
}

function draw(){
 const a=cos(yaw),b=sin(yaw),d=cos(tilt),e=sin(tilt)
 ctx.clearRect(0,0,800,650)
 ctx.globalCompositeOperation='lighter'
 for(const [line,color,width] of points){
 ctx.beginPath()
 for(let i=0;i<line.length;i+=3){
 const x=line[i],y=line[i+1],z=line[i+2],Z=x*b+z*a,k=zoom*1050/(1050-y*e-Z*d)
 ctx.lineTo(400+(x*a-z*b)*k,325+(y*d-Z*e)*k)
 }
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 if(points.length)nacre(a,b,d,e)
}
function form(samples){
 points=[]
 const mean=f=>samples.reduce((a,s)=>a+f(s),0)/samples.length
 const pitch=mean(s=>s[1]),phase=Math.log2(1+pitch/100),power=Math.min(1,mean(s=>s[0])*7)
 function strand(fn,h,s,l,alpha,w){
 const path=[]
 for(let i=0;i<=128;i++)path.push(...fn(i*PI/64))
 points.push([path,'hsla('+h+','+s+'%,'+l+'%,'+alpha+')',w])
 }
 shellPhase=phase
 for(let j=0;j<180;j++){
 const v=j*PI/90
 strand(t=>{
 const u=t+.29*sin(v+2*t),r=170+23*cos(5*u+phase)+16*sin(3*u-v)+33*cos(v+3*u)+10*sin(7*u+v)
 return [r*cos(u),r*sin(u),87*sin(v+3*u)+50*cos(2*u)]
 },280+75*sin(v*3),85,68+14*cos(5*v),.025+.018*Math.pow(cos(6*v),8),.85)
 }
 const measured=samples.some(s=>s[3]?.length)
 for(let i=0;i<8;i++){
 const amp=measured?mean(s=>s[3]?.[i]||0):.55
 if(amp<.002)continue
 const note=((69+12*Math.log2((pitch||220)*(i+1)/440))%12+12)%12
 const hue=measured?[355,12,29,44,53,130,166,209,225,247,270,289][Math.round(note)%12]:[205,350,27,52,135,260,288,190][i]
 for(let j=0;j<78;j++){
 const v=j/77-.5,q=sin(j*347+i)*.07
 strand(t=>{
 const r=(85+16*power+v*28)*(1-cos(t)),u=i*PI/4+phase*.43+.47*sin(t)+v*.38+q*sin(3*t)+.19*cos(2*t)
 return [r*cos(u)+18*sin(t),r*sin(u),85*sin(t+i*2)+v*58+21*cos(3*t+v)]
 },hue+10*v,94,55+12*cos(5*v),(.045+.08*Math.sqrt(amp))*(1.1-Math.abs(v)),j%10?.78:4)
 }
 }
 draw()
}
el('scaleBloom').oninput=e=>{zoom=Number(e.target.value);draw()}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e}
canvas.onpointermove=e=>{if(drag){yaw+=(e.clientX-drag.clientX)/100;tilt+=(e.clientY-drag.clientY)/100;drag=e;draw()}}
canvas.onlostpointercapture=()=>drag=null
canvas.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();yaw+=.14*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));tilt+=.14*((e.key==='ArrowDown')-(e.key==='ArrowUp'));draw()}}
form(Array.from({length:60},(_,i)=>[.08+.06*Math.sin(i*.31),180+40*Math.cos(i*.2),1100]))
window.showPortrait=(phase,list)=>{
 current={phase,intent:el('intent').value,samples:list.map(s=>[s.rms||0,s.f0||0,s.cent||0,s.harm||null])}
 form(current.samples);el('caption3').textContent=phase+' · '+current.intent
 el('save3').disabled=false;el('reflection').value='';el('status3').textContent=''
}
window.clearPortrait=()=>{current=null;points=[];draw();el('save3').disabled=true;el('caption3').textContent='Ready for a new tone';el('reflection').value='';el('intent').value=''}
const key='hb-portrait-v1'
function notes(){return JSON.parse(localStorage.getItem(key)||'[]')}
function refresh(){
 const box=el('entries');box.replaceChildren()
 for(const n of notes()){
 const row=document.createElement('article'),p=document.createElement('p'),view=document.createElement('button'),del=document.createElement('button')
 p.textContent=new Date(n.time).toLocaleString()+' · '+n.phase+' · '+n.intent+' — '+n.note
 view.textContent='View form';view.onclick=()=>{form(n.samples);el('caption3').textContent='Saved · '+n.intent+' · '+n.phase;el('save3').disabled=true;canvas.scrollIntoView({block:'center'})}
 del.textContent='Delete';del.onclick=()=>{if(confirm('Delete this Field Note?')){localStorage.setItem(key,JSON.stringify(notes().filter(x=>x.time!==n.time)));refresh()}}
 row.append(p,view,del);box.append(row)
 }
}
el('save3').onclick=()=>{try{localStorage.setItem(key,JSON.stringify([{...current,note:el('reflection').value,time:Date.now()},...notes()]));refresh();el('status3').textContent='Saved on this browser.';el('save3').disabled=true}catch{el('status3').textContent='Could not save. Check browser storage.'}}
try{refresh()}catch{el('status3').textContent='Browser storage unavailable.'}
})()
