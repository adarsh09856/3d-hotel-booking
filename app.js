import {connected,request,escape,btn,day,actions,bill,rooms,menu,wings,num} from './service.js'
import {world} from './world.js'
import {bay,number,exterior,suite,ease,blend,fly} from './scene.js'
const $=s=>document.querySelector(s),v=$('canvas'),dialog=$('dialog'),sheet=$('#sheet'),spots=$('#spots'),panel=$('section')
const money=n=>'₹'+n.toLocaleString('en-IN')
let render
if(window.top===window){
 const loader=document.createElement('div')
 loader.id='loading'
 loader.innerHTML='<small>Interactive tour</small><h2>Resort booking</h2><progress value="0" max="1" aria-label="Preparing hotel"></progress><p>Preparing your tour</p>'
 document.body.appendChild(loader)
}
let unavailable=false;try{render=world(v)}catch(e){document.querySelector("#loading")?.remove();console.error(e);panel.innerHTML='<h2>Turn on hardware acceleration to explore the hotel in WebGL 2.</h2>';unavailable=true;render=Object.assign(()=>[],{ready:Promise.resolve()})}
let wing=0,venue=0,served=-1
let state=exterior(.43,0,38),mode='island',action,start,view=0,last=0,dirty=true
let renderScale=1,lateFrames=0
function size(){let d=renderScale*Math.min(1.75,Math.max(1.15,devicePixelRatio),1380/innerWidth,1320/innerHeight);v.width=Math.round(innerWidth*d);v.height=Math.round(innerHeight*d);dirty=true}
onresize=size
const center=i=>[0,-31,31][i]
function draw(t){
 state.wing=wing;state.served=served;const pts=render({...state,offset:state.offset??center(wing)},v.width,v.height,t)
 pts.forEach(([x,y],i)=>{let el=spots.children[i];if(el){el.style.left=Math.max(38/innerWidth,Math.min(1-38/innerWidth,x/v.width))*100+'%';el.style.top=Math.max(.14,Math.min(.72,y/v.height))*100+'%'}})
}
let targetPose=null,previousTime=0
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function animate(fn,ms,done){
 targetPose=null

 action={fn,ms:matchMedia('(prefers-reduced-motion: reduce)').matches?1:ms,done,from:performance.now()}
}
const effects=new Map()
function change(key,to,ms){
 effects.set(key,{to,from:state[key],start:performance.now(),ms:matchMedia('(prefers-reduced-motion: reduce)').matches?1:ms})
}
function loop(t){
 const dt=Math.min(56,Math.max(1,t-previousTime))
 previousTime=t
 if(!spatial){requestAnimationFrame(loop);return}
 // Adapt the drawing buffer on slower GPUs without changing the CSS or touch targets.
 if(!dialog.open&&!document.hidden&&spatial&&t>2400&&renderScale>.77){
 lateFrames=dt>44?lateFrames+1:Math.max(0,lateFrames-1)
 if(lateFrames>16){renderScale*=.875;lateFrames=0;size()}
 }
 scrub(dt)
 if(targetPose){
  const factor=reduced.matches?1:1-Math.exp(-dt/48)
  let settled=true
  for(const key in targetPose){
   const gap=targetPose[key]-state[key]
   if(Math.abs(gap)<.00018)state[key]=targetPose[key]
   else{state[key]+=gap*factor;settled=false}
  }
  if(settled)targetPose=null
  dirty=true
 }
 if(action){let {fn,ms,done,from}=action,u=Math.min(1,Math.max(0,(t-from)/ms));state=fn(u);dirty=true;if(u===1){action=null;done?.()}}
 for(const [key,e] of effects){
  const u=ease((t-e.start)/e.ms)
  state[key]=e.from+(e.to-e.from)*u
  dirty=true
  if(u===1){effects.delete(key);ui()}
 }
 if(spatial&&(dirty||(!dialog.open&&t-last>32&&!(mode==='tour'&&state.z<0&&Math.cos(state.yaw)>.68)))){draw(t/1000);last=t;dirty=false}
 requestAnimationFrame(loop)}
function move(to,ms,done){
 const a={...state,offset:state.offset??center(wing)}
 animate(t=>{let result=blend(a,to,ease(t))
 for(let k of ['night','open'])if(!(k in to))result[k]=state[k]
 return result},ms,done)
}
function venuePose(n){return {...exterior(0,0,18),offset:0,x:n?19:-19.17,y:1.47,z:n?17.66:15.86,pitch:-.074,fov:49,wide:20}}
function venueFlight(from,end,t){
 // Move through the open side of each pavilion, clear of the roof.
 let x=ease(t),inv=1-x,p=blend(from,end,x);p.offset=(from.offset??center(wing))*inv+(end.offset??center(wing))*x
 const along=(a,b,c,d)=>inv**3*a+3*inv**2*x*b+3*inv*x*x*c+x**3*d
 p.x=along(from.x,from.x,end.x,end.x)
 p.y=along(from.y,from.y+.38,end.y+.26,end.y)
 p.z=along(from.z,26,25,end.z)
 return p
}
function visit(n){
 activate();scrubbing=false;path.hidden=false
 dialog.close()
 if(mode==='tour'||mode==='island'||mode==='model')pathIndex=wing*6+state.room
 const inside=mode==='tour',from={...state},end=venuePose(n),a={...exterior(),offset:center(wing)},base=suite(state.room)
 from.yaw=base.yaw+Math.atan2(Math.sin(from.yaw-base.yaw),Math.cos(from.yaw-base.yaw))
 venue=n;lock()
 animate(t=>{
 if(!inside)return venueFlight(from,end,t)
 if(t<.2)return blend(from,base,ease(t/.2))
 if(t<.57)return fly(a,base.room,1-(t-.2)/.37)
 return venueFlight(a,end,(t-.57)/.43)
 },inside?5250:2800,()=>{mode='venue';ui()})
}
function ui(){
 path.hidden=false
 if(!scrubbing&&mode!=='flight'){
 route=routeGoal=mode==='venue'?(venue?2.45:1.68):mode==='tour'?[.52,.82,1][view]:0
 path.value=route
 }
 $('#galleryBack').hidden=mode==='island'

 const bar=$('#wing')
 bar.hidden=!['island','model'].includes(mode)
 if(!bar.hidden){bar.innerHTML=wings.map((w,i)=>'<button class="'+(i===wing?'active':'')+'">'+w+'</button>').join('')
 ;[...bar.children].forEach((b,i)=>b.onclick=()=>{const src=state.offset??center(wing);wing=i;state.offset=src;ui();move({...exterior([.18,-.13,.13][i],mode==='model'?1:0,34),offset:center(i)},1500)})}
 if(mode==='venue'){
 document.querySelector('aside').hidden=false;spots.replaceChildren()
 panel.innerHTML='<div><small>Guest services</small><h1>'+(venue?'The restaurant':'Reception')+'</h1><p>Drag to look · Tap the '+(venue?'waiter':'host')+' for service</p></div><nav><button id="resort">Resort</button><button id="other">'+(venue?'Reception':'Restaurant')+'</button><button class="primary" id="deskAction">'+(venue?'Order to room':'Guest desk')+'</button></nav>'
 $('#resort').onclick=()=>go('island')
 $('#other').onclick=()=>visit(1-venue)
 $('#deskAction').onclick=venue?menuView:reception
 dirty=true;return
 }
 document.querySelector('aside').hidden=mode!=='tour';
 let {room,open,night}=state,[title,desc,price]=rooms[wing*6+room],island=mode==='island',tour=mode==='tour'
 spots.innerHTML=tour?'':rooms.slice(wing*6,wing*6+6).map(([name],i)=>'<button aria-label="Enter '+name+'">'+num(wing*6+i)+'</button>').join('')
 ;[...spots.children].forEach((el,i)=>el.onclick=()=>enter(i))
 let b=(id,label,p=false)=>'<button id="'+id+'" class="'+(p?'primary':'')+'">'+label+'</button>'
 panel.innerHTML='<div><small>'+(tour?'Suite '+num(wing*6+room)+'　/　'+desc:island?'Resort collection　 /　 18 suites':'Drag to rotate　 /　 Tap a floor')+'</small><h1>'+(tour?title:island?'Choose your view.':'Explore the suites.')+'</h1><p>'+(tour?money(price)+' / night · Scroll to tour · Drag to look':island?'Scroll to fly inside or choose a suite.':'Two suites per floor in each wing.')+'</p></div><nav>'+(tour?b('back','Resort')+b('next','Next suite ↗')+b('reserve','Reserve →',true):b('toggle',island?'Lift the roof ↗':'← Resort',true)+b('list','Find rooms')+(island?'':b('orbit','Rotate ↻')))+'</nav>'+(tour?'<nav class="tour">'+b('fabric',open>.5?'Close curtains':'Open curtains')+b('sun',night>.5?'Daylight':'Sunset')+b('look',['Ocean view','Terrace','Room view'][view])+'</nav>':'')
 if(!tour){$('#toggle').onclick=()=>go(island?'model':'island');$('#list').onclick=list;if(!island)$('#orbit').onclick=()=>{let a=state.yaw;animate(t=>exterior(a+(.45-a)*ease(t)-.48*Math.sin(t*Math.PI),1,30),4200)}}
 else{
 $('#back').onclick=()=>go('island');$('#next').onclick=()=>{if(room===5)wing=(wing+1)%3;enter((room+1)%6)};$('#reserve').onclick=book
 $('#fabric').onclick=()=>change('open',(effects.get('open')?.to??state.open)>.5?0:1,850)
 $('#sun').onclick=()=>change('night',(effects.get('night')?.to??state.night)>.5?0:1,1200)
 $('#look').onclick=()=>{view=(view+1)%3;const dest=suite(room,view);dest.yaw+=Math.round((state.yaw-dest.yaw)/6.283)*6.283;change('open',1,590);move({x:dest.x,z:dest.z,yaw:dest.yaw,pitch:dest.pitch},1900,ui)}
 }
 dirty=true
}
function lock(){$('#galleryBack').hidden=false;$("#wing").hidden=true;effects.clear();document.querySelector('aside').hidden=true;panel.replaceChildren();spots.replaceChildren();mode='flight';start=null}
function go(next){
 if(mode==='flight'){
 if(action){action=null;mode='island';scrubbing=false;lock();move({...aerial(),offset:center(wing)},1450,()=>{mode='island';ui()})}
 else drive(0)
 return
 }
 scrubbing=false
 let a={...state},outside=mode!=='tour',lobby=mode==='venue';lock()
 let end=exterior(next==='model'?-.29:.18,next==='model'?1:0,next==='model'?29:31)
 if(next==='island')end={...aerial(),offset:center(wing),room:pathIndex%6}
 if(!outside){a.yaw=.78+Math.atan2(Math.sin(a.yaw-.78),Math.cos(a.yaw-.78));let e=suite(a.room)
 animate(t=>t<.38?blend(a,e,ease(t/.38)):fly(end,a.room,1-(t-.38)/.62),3250,()=>{mode=next;ui()})}
 else if(lobby)animate(t=>venueFlight(a,end,t),2400,()=>{mode=next;ui()})
 else move(end,1900,()=>{mode=next;ui()})
}
function enter(room,after){
 activate();scrubbing=false;path.hidden=false
 dialog.close();let a={...state},inside=mode==='tour',lobby=mode==='venue';lock();view=0
 pathIndex=wing*6+room
 routeStart={...aerial(),offset:center(wing)}
 if(inside){let e=suite(a.room),mid=exterior(-.18,0,27);mid.y=12;mid.pitch=-.24;a.yaw=.78+Math.atan2(Math.sin(a.yaw-.78),Math.cos(a.yaw-.78))
 animate(t=>{
 const p=t<.22?blend(a,e,ease(t/.22)):t<.61?fly(mid,a.room,1-(t-.22)/.39):fly(mid,room,(t-.61)/.39)
 const old=a.offset??center(a.wing??wing)
 p.offset=old+(center(wing)-old)*ease((t-.44)/.34)
 return p
 },5700,()=>{mode='tour';ui();after?.()})}
 else if(lobby)animate(t=>t<.4?venueFlight(a,exterior(),t/.4):fly(exterior(),room,(t-.4)/.6),5200,()=>{mode='tour';ui();after?.()})
 else{
 // A wheel event during arrival can take over from this exact position.
 routeStart={...a,offset:a.offset??center(a.wing??wing)}
 animate(t=>{
 route=routeGoal=.52*t;path.value=route
 return pathState(route,pathIndex)
 },3900,()=>{mode='tour';ui();after?.()})
 }
}
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h))
v.onpointerdown=e=>{if(mode==='flight'||e.button!==0)return;scrubbing=false;if(action&&mode==='tour')ui();action=null;targetPose=null;v.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,{...state}]}
v.onpointermove=e=>{if(!start)return
 let [x,y,a]=start,dx=e.clientX-x,dy=e.clientY-y
 if(mode==='tour'||mode==='venue'){targetPose={yaw:a.yaw+dx*.006,pitch:clamp(a.pitch+dy*.005,-1.23,1.2)}}
 else {let angle=clamp(a.yaw-dx*.004,-.55,.55);const {x,z}=exterior(angle,a.spread,Math.hypot(a.x,a.z));targetPose={x,z,yaw:angle,pitch:clamp(a.pitch+dy*.001,-.44,-.26)}}
 dirty=true}
// The signposted suites, adjacent wings and staff respond directly to taps.
function pick(e){
 const r=v.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=1-(e.clientY-r.top)/r.height*2
 if(mode==='island'||mode==='model')return render.pickRoom(x,y)
 if(mode==='venue'&&render.pickStaff(x,y))return 18
 return -1
}
v.addEventListener('pointermove',e=>{
 if(!start&&spatial&&!action&&!scrubbing&&e.pointerType==='mouse')v.style.cursor=pick(e)>=0?'pointer':'grab'
})
v.onpointerup=e=>{
 if(!start||Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>6)return
 const choice=pick(e)
 start=null;v.style.cursor='grab'
 if(choice===18){venue?menuView():reception();return}
 if(choice>=0){wing=Math.floor(choice/6);enter(choice%6)}
}
v.onlostpointercapture=()=>start=null
v.onpointercancel=()=>{start=null;touch=null}
function walk(forward,right){
 if(dialog.open||!(mode==='tour'||mode==='venue'))return
 const {x,z,yaw}={...state,...targetPose}
 if(mode==='venue'){
 const cx=venue?19:-19
 targetPose={...targetPose,x:clamp(x-forward*Math.sin(yaw)+right*Math.cos(yaw),cx-(venue?.86:2.47),cx+(venue?.86:2.47)),z:clamp(z-forward*Math.cos(yaw)-right*Math.sin(yaw),venue?15.65:13.89,18.04)}
 action=null;return
 }
 let origin=bay(state.room),nx=clamp(x-origin-forward*Math.sin(yaw)+right*Math.cos(yaw),-4.77,4.82),nz=clamp(z-forward*Math.cos(yaw)-right*Math.sin(yaw),-5.12,3.74)
 if((nx<.54&&nz< -1.78)||(nx>2.18&&nz<-.18)||(nz>.15&&(nx<1.04||nx>1.84))||(Math.abs(nz)<.4&&state.open<.65))return
 action=null;targetPose={...targetPose,x:nx+origin,z:nz}}
document.querySelectorAll('aside button').forEach((b,i)=>b.onclick=()=>walk(i?-.65:.65,0));onkeydown=e=>{if(!spatial||e.target===path)return;let dir={ArrowUp:[.38,0],ArrowDown:[-.38,0],ArrowLeft:[0,-.38],ArrowRight:[0,.38],w:[.38,0],s:[-.38,0],a:[0,-.38],d:[0,.38]}[e.key];if(dir&&!dialog.open){e.preventDefault();walk(...dir)}}
// WebGL is the default. Only use stills if WebGL cannot initialize.
const collection=$('#collection'),stage=$('#stage'),path=$('#path')
const scenes=['resort',...rooms.map((r,i)=>'suite'+i),'lobby','waiter','dining']
const focus=[49,29,36,52,30,41,39,39,58,36,36,50,40,33,58,35,40,25,42,53,50,54]
const picture=(i,id='')=>'<div class="picture" '+id+' style="--focus:'+focus[i]+'%"><img src="assets/stays/'+scenes[i]+'.webp" alt="'+(i===0?'Palm-lined resort and swimming pool':i===19?'A welcome at reception':i===20?'Table service':i===21?'Breakfast in the suite':rooms[i-1][0]+' interior')+'" draggable="false"></div>'
let pageNo=0,spatial=false,route=0,routeGoal=0,scrubbing=false
function pageMarkup(i){
 const r=rooms[i-1],room=Boolean(r)
 const [tag,title,sub,cta,option]=room?
 [wings[Math.floor((i-1)/6)]+'   /   Suite '+num(i-1),r[0],r[1]+'   ·   '+money(r[2])+' per night','Walk in 3D','Reserve →']:
 i===0?['Three wings   /   18 suites','By the sea.','A coastal retreat, one suite at a time.','Explore in 3D','Find rooms →']:
 i===19?['The front desk','Welcome in.','Check in, manage your stay or ask for assistance.','Visit in 3D','Guest desk →']:
 i===20?['The restaurant','At your table.','From fresh masala chai to Goan fish curry.','Visit in 3D','View menu →']:
 ['In-room dining','A slow morning.','Order breakfast from the comfort of your suite.','Back to top','My stays →']
 return '<div class="page" id="stop'+i+'">'+picture(i)+'<div class="story"><div><small>'+tag+'</small><h1>'+title+'</h1><p>'+sub+'</p></div><nav><button data-walk="'+i+'">'+cta+'</button><button class="primary" data-open="'+i+'">'+option+'</button></nav></div></div>'
}
if(unavailable)collection.innerHTML=scenes.map((_,i)=>pageMarkup(i)).join('')
const pages=[...collection.children]
function updatePage(i){
 pageNo=Math.max(0,Math.min(pages.length-1,i))
 $('#position').textContent=String(pageNo+1).padStart(2,'0')+' / '+pages.length
 $('#progress').style.transform='scaleX('+((pageNo+1)/pages.length)+')'
 $('#hint').textContent=pageNo===0?'Scroll to explore ↓':pageNo===21?'Back to top':'Scroll for more'
}
function jumpPage(i){
 const next=pages[(i+pages.length)%pages.length]
 next.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'})
}
$('#previous').onclick=()=>jumpPage(pageNo-1)
$('#following').onclick=()=>jumpPage(pageNo+1)
addEventListener('scroll',()=>{if(unavailable)updatePage(Math.round(scrollY/pages[0].offsetHeight))},{passive:true})
if(unavailable){
 updatePage(0)
 $('#hint').textContent='WebGL 2 unavailable · Photo preview'
}
function activate(){
 if(spatial)return
 spatial=true;document.body.classList.add('spatial');dirty=true;size()
}
async function menuView(){
 try{
 const active=(await request({action:'list'})).stays.filter(s=>s.status==='In house')
 if(active.length===1){current=active[0];services(true)}
 else if(active.length>1)await stays()
 else show(photo('food')+'<h2>In-room dining</h2><p>Check in to place an order.</p>'+menu.filter(m=>m[2]==='Dining').map(m=>'<div class="line">'+m[0]+'<span>'+money(m[1])+'</span></div>').join('')+btn('stays','My stays'))
 }catch(e){show('<p>'+escape(e.message)+'</p>')}
}
collection.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.open!==undefined){
 const i=+b.dataset.open
 return i===0?list():i===19?reception():i===20?menuView():i===21?$('#keys').click():book(i-1)
 }
 let i=+b.dataset.walk
 if(i===21)return jumpPage(0)
 if(unavailable)return show('<h2>3D tour unavailable</h2><p>Enable WebGL 2 to walk through the resort. You can still browse rooms and reserve a stay.</p>'+btn('list','Find rooms'))
 action=null;mode='island';state=exterior();route=routeGoal=0;scrubbing=false;path.value=0;view=0
 if(i===0){wing=0;activate();ui();move(exterior(.11,0,30),1150)}
 else if(i>=19)visit(i-19)
 else{wing=Math.floor((i-1)/6);enter((i-1)%6)}
}
// One reversible 3D camera path from the pool to the suite, lobby and dining room.
let routeStart=null,pathIndex=2
const aerial=()=>({...exterior(.11,0,innerWidth<700?44:58),y:innerWidth<700?17:22,pitch:-.287,offset:0})
function pathState(u,index){
 const id=index%6,bed=suite(id),sea=suite(id,1),terrace=suite(id,2)
 const off=center(Math.floor(index/6))
 if(u<=.52){const start=routeStart||aerial(),f=u/.52,cam=fly(start,id,f)
 cam.offset=(start.offset??off)+(off-(start.offset??off))*ease(f*1.8)
 return cam}
 if(u<=.82)return blend(bed,sea,ease((u-.52)/.3))
 if(u<=1)return blend(sea,terrace,ease((u-.82)/.18))
 const reception=venuePose(0),dining=venuePose(1)
 if(u<=1.33){
 const a=ease((u-1)/.33)
 const corner={...aerial(),x:-7.4,y:9,z:25,pitch:-.22,yaw:1.03}
 const s=blend(terrace,corner,a);s.offset=off*(1-ease((a-.4)/.6))
 s.x=terrace.x+(corner.x-terrace.x)*ease(a*1.35-.35)
 s.y=terrace.y+(corner.y-terrace.y)*ease(a*1.39-.39)
 return s
 }
 if(u<=1.68)return venueFlight({...aerial(),x:-7.4,y:9,z:25,pitch:-.22,yaw:1.03},reception,(u-1.33)/.35)
 if(u<=1.86)return blend(reception,{...reception,x:-19.36,z:14.66,y:1.56,pitch:-.028},ease((u-1.68)/.18))
 if(u<=2.45){
 const v=ease((u-1.86)/.59)
 const s=venueFlight({...reception,x:-19.36,z:14.66,y:1.56,pitch:-.028},dining,(u-1.86)/.59)
 s.y+=Math.sin(Math.PI*v)**2*6.8
 return s
 }
 return blend(dining,{...dining,z:16.55,x:19.34,pitch:-.14,y:1.57,yaw:.064},ease((u-2.45)/.25))
}
function drive(u){
 if(!spatial||dialog.open)return
 if(!scrubbing){
 if(mode==='tour'){pathIndex=wing*6+state.room;routeStart??={...aerial(),offset:center(wing)}}
 else if((mode==='island'||mode==='model')&&route===0){pathIndex=wing*6+state.room;routeStart={...state}}
 if(action&&mode==='flight')routeGoal=route
 targetPose=null;effects.clear();action=null;start=null;scrubbing=true
 }
 routeGoal=clamp(u,0,2.7)
}
function poseAt(u,idx){
 pathIndex=idx;wing=Math.floor(idx/6)
 const old=[mode,view,venue,state.room,state.wing].join('/')
 const m=u<.023?'island':u>=.49&&u<=1.035?'tour':u>=1.66&&u<=1.897||u>=2.43?'venue':'flight'
 state=pathState(u,idx);state.wing=wing
 view=u>.9?2:u>.67?1:0
 venue=u>2.1?1:0
 mode=m
 if([mode,view,venue,state.room,state.wing].join('/')!==old){
 if(mode==='flight')lock();else ui()
 }
 path.value=u;dirty=true
}
function scrub(dt){
 if(!scrubbing)return
 route+=(routeGoal-route)*(reduced.matches?1:1-Math.exp(-dt/105))
 if(Math.abs(route-routeGoal)<.00035)route=routeGoal
 poseAt(route,pathIndex)
 if(route===routeGoal)scrubbing=false
}
function shift(delta){
 let base=scrubbing?routeGoal:route
 if(base>=2.699&&delta>0&&!scrubbing){go('island');return}
 if(base<=0&&delta<0)return
 drive(base+delta)
}
path.oninput=()=>drive(+path.value)
window.addEventListener('wheel',e=>{
 if(!spatial||dialog.open||e.ctrlKey)return
 e.preventDefault();shift(clamp(e.deltaY*(e.deltaMode===1?16:1)/1460,-.105,.105))
},{passive:false})
let touch=null
v.addEventListener('touchstart',e=>{if(e.touches.length===1)touch=[e.touches[0].clientX,e.touches[0].clientY]},{passive:true})
v.addEventListener('touchmove',e=>{
 if(!touch||e.touches.length!==1)return
 const p=e.touches[0],dy=touch[1]-p.clientY,dx=touch[0]-p.clientX
 if(Math.abs(dy)>Math.abs(dx)*1.1){start=null;shift(dy/innerHeight*.74)}
 touch=[p.clientX,p.clientY]
},{passive:true})
addEventListener('keydown',e=>{
 if(dialog.open||!spatial)return
 if(e.key==='Escape')go('island')
 if(e.key==='PageDown'||e.key==='PageUp'){e.preventDefault();shift(e.key==='PageDown'?.145:-.145)}
})
$('#galleryBack').onclick=()=>go('island')
$('#lobby').onclick=()=>visit(0)
$('#dining').onclick=()=>visit(1)

let current=null,serviceTimer,lastData='',pending=false
const photo=k=>spatial?'':picture(k==='food'?20:k==='hotel'?0:19,'id="bookPic"')
const footer='<footer>© 2026 Adarsh Nule · <a href="https://www.instagram.com/swe_adarsh_nule/" target="_blank" rel="noopener">Get code ↗</a> · <a href="mailto:support@kodewaves.in">Hire me</a> · <a href="mailto:support@kodewaves.in?subject=Buy%20me%20a%20coffee">Buy me a coffee by email</a><br><a href="mailto:support@kodewaves.in">support@kodewaves.in</a></footer>'
function show(content,watch=false){
 clearInterval(serviceTimer)
 sheet.innerHTML=content+'<p role="status" class="hint" id="notice"></p>'+footer
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 if(watch)serviceTimer=setInterval(async()=>{
 if(pending||document.hidden||!current)return
 const id=current.id
 try{
 const s=(await request({action:'list'})).stays.find(a=>a.id===id)
 if(s&&dialog.open&&$('#folio')&&JSON.stringify(s)!==lastData){const scroll=dialog.scrollTop;folio(s);dialog.scrollTop=scroll}
 }catch(e){if($('#notice'))$('#notice').textContent=e.message}
 },2200)
}
dialog.onclose=()=>clearInterval(serviceTimer)
$('#close').onclick=()=>dialog.close()
function reception(){
 show(photo('')+'<small>Reception　 /　 Guest services</small><h2>Welcome to the resort.</h2><p>Choose a suite or open your stay to check in, request service and review your bill.</p><nav>'+btn('list','Find a room')+btn('stays','My stays')+btn('india','Hotels in India ↗')+'</nav><div class="line"><b>Explore in 3D</b><span>Lobby & dining</span><nav>'+btn('lobby','Visit reception')+btn('dining','Visit restaurant')+'</nav></div><p class="hint">'+(connected?'Local resort demo':'Browser demo · Simulated service')+' · No charges or real bookings.</p>')
}
const real=[
 ['Goa','Taj Fort Aguada Resort & Spa','taj-fort-aguada-goa',[
 ['Sea-view deluxe double',29,3],['Garden-view luxury king',44,3],['Garden cottage · double',37,3],['Garden cottage · twin',37,3],['Sea-view cottage · double',37,3],['Hermitage · garden villa',74,3],['Hermitage · sea villa',74,3],['Hermitage · two bedrooms',153,6],['Presidential · three bedrooms',209,9]]],
 ['Kumarakom, Kerala','Taj Kumarakom Resort & Spa','taj-kumarakom-kerala',[
 ['Heritage · lagoon or pool view',48,3],['Premium lagoon cottage',49,3],['Lotus garden villa',86,4],['Private plunge pool villa',151,4],['Luxury two-bedroom villa',172,6]]],
 ['Udaipur, Rajasthan','Taj Lake Palace','taj-lake-palace-udaipur',[
 ['Garden-view luxury double','21–33',2],['Garden-view luxury twin','21–33',2],['Lake-view palace double','28–42',3],['Lake-view royal suite','53–59',3],['Grand presidential lake suite',161,3]]],
 ['Andaman Islands','Taj Exotica Resort & Spa','taj-exotica-andamans',[
 ['Deluxe villa',147,4],['Mangrove-facing deluxe villa',147,4],['Luxury villa',147,4],['Two-bedroom pool villa',265,6],['Tata suite',595,8]]],
 ['Jaipur, Rajasthan','Rambagh Palace','rambagh-palace-jaipur',[
 ['Palace king room','46–51',3],['Palace twin room','46–51',3],['Historical suite','65–70',3],['Royal suite','102–107',3],['Garden-view grand royal suite','139–144',3],['Grand presidential suite',167,3]]]
]
function directory(){
 show('<small>Official hotel listings</small><h2>Stays across India</h2><p>Compare published room sizes and guest limits. Open the hotel for photos, rates, availability and real reservations. These hotels are separate from the 3D demo.</p><div class="entry"><label>Destination<select id="dest"><option value="">All destinations</option>'+real.map(([city])=>'<option>'+city+'</option>').join('')+'</select></label><label>Guests<select id="party">'+[1,2,3,4,5,6,7,8,9].map(n=>'<option '+(n===2?'selected':'')+'>'+n+'</option>').join('')+'</select></label></div><div id="results"></div>'+btn('reception','← Reception'))
 function results(){
 let count=0
 const html=real.filter(([city])=>!$('#dest').value||$('#dest').value===city).map(([city,hotel,url,types])=>{
 const eligible=types.filter(t=>t[2]>=+$('#party').value)
 if(!eligible.length)return ''
 count+=eligible.length
 return '<article><small>'+city+'</small><h2>'+hotel+'</h2><ul class="spec">'+eligible.map(([type,area,limit])=>'<li>'+type+' <span>'+area+' m² · up to '+limit+'</span></li>').join('')+'</ul><nav><a href="https://www.tajhotels.com/en-in/hotels/'+url+'/rooms-and-suites" target="_blank" rel="noopener noreferrer">Rooms & booking ↗</a><a href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(hotel+' '+city)+'" target="_blank" rel="noopener noreferrer">Map ↗</a></nav></article>'
 }).join('')
 $('#results').innerHTML=count?'<small>'+count+' room '+(count===1?'type':'types')+'</small>'+html:'<p>No single room listed here fits this group. Try another destination or split your group across rooms.</p>'
 }
 $('#dest').onchange=$('#party').onchange=results;results()
}


function dateFields(){return '<div class="entry"><label>Arrival<input id="arrival" type=date required min="'+day()+'" value="'+dates.arrival+'"></label><label>Departure<input id="departure" type=date required min="'+day(1)+'" value="'+dates.departure+'"></label></div>'}
let dates={arrival:day(),departure:day(2)},lookup=0
function listen(fn){
 const a=$('#arrival'),b=$('#departure')
 async function update(){
 let id=++lookup
 if(!a.isConnected)return
 if(a.value){b.min=new Date(a.valueAsNumber+86400000).toISOString().slice(0,10);if(b.value&&b.value<=a.value)b.value=b.min}
 const query={arrival:a.value,departure:b.value}
 $('#notice').textContent=''
 fn(null)
 try{
 if(!a.value||!b.value)throw Error('Choose your dates.')
 const data=await request({action:'available',...query})
 if(id!==lookup||!a.isConnected)return
 dates=query;fn(data.busy)
 }catch(e){if(a.isConnected&&id===lookup)$('#notice').textContent=e.message}
 }
 a.onchange=b.onchange=update;update()
}
function list(){
 show('<small>18 suites · 3 wings</small><h2>Find a room</h2>'+dateFields()+'<div class="entry"><label>Wing<select id="building"><option value="">All wings</option>'+wings.map((w,i)=>'<option value="'+i+'">'+w+'</option>').join('')+'</select></label><label>Sort<select id="sort"><option>Room</option><option>Lowest rate</option></select></label></div><div id="found"></div>')
 let busy
 function results(){
 if(!busy){$('#found').textContent='Checking availability…';return}
 const options=rooms.map((r,i)=>i).filter(i=>!busy.includes(i)&&(!$('#building').value||+$('#building').value===Math.floor(i/6))).sort((a,b)=>$('#sort').selectedIndex?rooms[a][2]-rooms[b][2]:num(a)-num(b))
 $('#found').innerHTML='<small>'+options.length+' available</small>'+options.map(i=>'<div class="line">'+picture(i+1)+'<b>'+num(i)+' · '+rooms[i][0]+'</b><span>'+money(rooms[i][2])+'</span><p>'+wings[Math.floor(i/6)]+' · '+rooms[i][1]+' · per night</p><nav>'+btn('visit','Tour in 3D','data-i="'+i+'"')+btn('reserve','Reserve','data-i="'+i+'"')+'</nav></div>').join('')
 }
 $('#building').onchange=$('#sort').onchange=results;listen(b=>{busy=b;results()})
}
function book(index){
 let i=Number.isInteger(index)?index:wing*6+state.room
 show((spatial?'':picture(i+1,'id="bookPic"'))+'<small>'+wings[Math.floor(i/6)]+'　/　'+num(i)+' · Demo</small><h2>'+rooms[i][0]+'</h2><form id="booking">'+dateFields()+'<div class="entry"><label>Guest name<input id="guest" type=text placeholder="First name" maxlength=40 required></label><label>Guests<select id="count"><option>2</option><option>1</option></select></label></div><label><input id="cruise" type=checkbox> Sunset cruise · ₹2,000 per guest</label><output></output><button disabled>Confirm demo stay →</button></form><nav>'+btn('list','Other rooms')+'</nav>')
 let busy=null
 const f=$('#booking')
 function quote(){
 const n=($('#departure').valueAsNumber-$('#arrival').valueAsNumber)/86400000
 const blocked=!busy||busy.includes(i)
 $('output').textContent=!busy?'Checking dates…':blocked?'Unavailable · Try another suite':n+' nights · '+money(n*rooms[i][2]+($('#cruise').checked?2000*+$('#count').value:0))
 $('form button').disabled=blocked
 }
 listen(b=>{busy=b;quote()})
 $('#count').onchange=$('#cruise').onchange=quote
 f.onsubmit=e=>{e.preventDefault();if(!busy||busy.includes(i)||dates.arrival!==$('#arrival').value||dates.departure!==$('#departure').value)return;send({action:'reserve',room:i,guest:$('#guest').value,guests:+$('#count').value,cruise:$('#cruise').checked,...dates})}
}
async function stays(){
 const data=await request({action:'list'})
 show('<small>Guest desk</small><h2>My stays</h2>'+data.stays.map(s=>'<article><small>'+s.status+' · '+s.id+'</small><h2>'+num(s.room)+' · '+rooms[s.room][0]+'</h2><p>'+s.arrival+' → '+s.departure+'</p>'+btn('open','Manage stay','data-id="'+s.id+'"')+'</article>').join('')+(data.stays.length?'':'<p>Bookings made in this browser will appear here.</p>')+'<nav>'+btn('list','Find a room')+btn('reception','Reception')+'</nav>')
}
function folio(s){
 current=s;lastData=JSON.stringify(s)
 const ready=s.status==='In house'&&s.jobs.some(j=>menu[j.item][2]==='Dining'&&j.status==='Delivered')
 served=ready?s.room:-1;dirty=true
 const active=s.status==='In house',past=s.status==='Checked out'
 show((past?'':photo(active?'hotel':''))+'<div id="folio"><small>'+s.status+'　/　'+s.id+'</small><h2>'+num(s.room)+' · '+rooms[s.room][0]+'</h2><p>'+escape(s.guest)+'　·　'+s.arrival+' → '+s.departure+'</p><nav>'+(active?btn('menu','Room service')+btn('support','Housekeeping')+btn('key','Save key')+btn('suite',ready?'View table service in 3D':'Enter suite'):'')+actions(s)+'</nav>'+(active?'<p class="hint">'+(connected?'Your service requests update here automatically.':'Browser demo · Service is simulated and updates automatically.')+'</p>':'')+bill(s)+'<nav>'+(past?btn('print','Print receipt'):'')+btn('stays','My stays')+btn('reception','Reception')+'</nav><p>'+(connected?'Demo only':'Browser demo')+' · No payment taken.</p></div>',active||s.status==='Reserved')
}
function services(dining){
 show(photo(dining?'food':'')+'<small>Suite '+num(current.room)+' · '+escape(current.guest)+'</small><h2>'+(dining?'In-room dining':'Guest services')+'</h2>'+menu.map(([name,price,team],i)=>(team==='Dining')!==dining?'':'<div class="line"><b>'+name+'</b><span>'+(price?money(price):'Included')+'</span><nav><select aria-label="Quantity for '+name+'">'+[1,2,3,4,5,6].map(n=>'<option>'+n+'</option>').join('')+'</select>'+btn('order','Request','data-i="'+i+'"')+'</nav></div>').join('')+btn('return','Back to stay'))
}
function key(s){
 const card=document.createElement('canvas');card.width=1200;card.height=720
 const p=card.getContext('2d'),g=p.createLinearGradient(0,0,1200,720);g.addColorStop(0,'#28564e');g.addColorStop(1,'#072522')
 p.fillStyle=g;p.fillRect(0,0,1200,720);p.strokeStyle='#dbc596';p.strokeRect(30,30,1140,660);p.fillStyle='#fff5dd'
 for(let [y,font,value] of [[132,'34px dm','DEMO KEY     /     '+s.id],[310,'104px cg',rooms[s.room][0]],[422,'44px dm','Suite '+num(s.room)+' · '+s.arrival+' → '+s.departure],[550,'28px dm','Souvenir only · No hotel access']]){p.font=font;p.fillText(value,88,y)}
 const a=document.createElement('a');a.href=card.toDataURL();a.download=s.id+'.png';a.click()
}
async function send(data){
 if(pending)return
 pending=true
 try{
 const result=await request(data)
 folio(data.action==='reserve'?result.stays[0]:result.stays.find(s=>s.id===data.id))
 }catch(e){$('#notice').textContent=e.message}finally{pending=false}
}
sheet.onclick=async e=>{
 const b=e.target.closest('[data-do]');if(!b||pending)return
 const {do:a,i,id,job,expected}=b.dataset
 try{
 if(a==='stays')return await stays()
 if(a==='open'||a==='return')return await send({action:'list',id:id||current.id})
 if(unavailable&&['suite','visit','lobby','dining'].includes(a)){show('<p>Turn on WebGL 2 to use the 3D tour.</p>'+btn('list','Find rooms'));return}
 if(a==='suite'){
 const room=current.room%6,house=Math.floor(current.room/6)
 dialog.close()
 const arrived=()=>{
 if(served!==current.room)return
 view=0
 let yaw=-1.05
 yaw+=Math.round((state.yaw-yaw)/6.283)*6.283
 move({x:bay(room)+1.64,z:-1.485,yaw,pitch:-.31},1250,ui)
 }
 if(mode==='tour'&&wing===house&&state.room===room){arrived();return}
 wing=house;enter(room,arrived);return
 }
 if(a==='visit'){wing=Math.floor(i/6);return enter(+i%6)}
 if(a==='reserve')return book(+i)
 if(a==='order')return await send({action:'order',id:current.id,item:+i,qty:+b.previousElementSibling.value})
 if(['cancel','checkout','void','checkin'].includes(a)){
 if(a!=='checkin'&&!b.dataset.sure){b.dataset.sure='yes';b.textContent='Confirm '+b.textContent.toLowerCase();return}
 return await send({action:a,id:current.id,job,expected})}
 const fn={reception,list,india:directory,menu:()=>services(true),support:()=>services(false),key:()=>key(current),print:()=>window.print(),lobby:()=>visit(0),dining:()=>visit(1)}[a]
 fn?.()
 }catch(err){$('#notice').textContent=err.message}
}
$('#keys').onclick=()=>stays().catch(e=>show('<p>'+escape(e.message)+'</p>'))
$('#services').onclick=reception
$('#india').onclick=directory


$('#place').onclick=async()=>{
 const clock=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'})
 show('<small>India　/　South Goa</small><h2>Palolem Beach</h2><p>'+clock.format(new Date())+' IST · Canacona</p><p id="forecast">Checking local weather…</p><p>This 3D resort is fictional. The map shows the real beach. Prices and reservations are for demonstration only.</p><a class="map" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=Palolem+Beach+Goa+India">Open beach map ↗</a><footer>Weather from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></footer>')
 const out=$('#forecast')
 try{let {current:c}=await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=15.01&longitude=74.02&current=temperature_2m,wind_speed_10m&timezone=Asia%2FKolkata',{signal:AbortSignal.timeout(6500)})).json()
 if(!Number.isFinite(c?.temperature_2m))throw Error()
 out.textContent=c.temperature_2m+' °C · Wind '+c.wind_speed_10m+' km/h · '+c.time.replace('T',' ')+' IST'
 }catch{out.textContent='Weather is currently unavailable.'}
}
size();ui();
 if(!unavailable){activate();state=aerial();ui()}
 await render.ready
if(spatial)draw(performance.now()/1000)
requestAnimationFrame(()=>{
 document.querySelector('#loading')?.remove()
 if(action)action.from=performance.now()
 requestAnimationFrame(loop)
 $('#keys').disabled=false
})



