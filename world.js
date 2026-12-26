import {bay} from './scene.js'
import * as T from './assets/three.module.min.js'
import {RoundedBoxGeometry} from './assets/round.js'
export const H=4.3, V=T.Vector3
export function world(canvas){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.045,550)
 const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true
 let seed=46
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const sun=new T.DirectionalLight(0xffebca,2.12),skyLight=new T.HemisphereLight(0xfffaff,0xe4c5a5,1.8)
 sun.position.set(-12,13,26);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536)
 Object.assign(sun.shadow.camera,{left:-23,right:23,top:22,bottom:-19,far:85});sun.shadow.normalBias=.025;sun.shadow.bias=-.00018
 scene.add(sun,skyLight);scene.fog=new T.FogExp2(0xfff5e4,.0048)
 gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.09
 const manager=new T.LoadingManager()
 let loaded
 const ready=new Promise(resolve=>loaded=resolve)
 manager.onLoad=loaded
 manager.onProgress=(url,n,total)=>{const bar=document.querySelector('#loading progress');if(bar)bar.value=n/total}
 const loader=new T.TextureLoader(manager)
 function load(name,srgb=false,repeat=1,y=repeat){
 const tex=loader.load('assets/'+name+'.jpg',()=>{gl.shadowMap.needsUpdate=true})
 if(srgb)tex.colorSpace=T.SRGBColorSpace
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(repeat,y);tex.anisotropy=2;return tex}
 const binary=new T.FileLoader(manager).setResponseType('arraybuffer')
 const volume=new T.Data3DTexture(null,116,44,108)
 volume.minFilter=volume.magFilter=T.LinearFilter
 binary.load('assets/lighting.bin',data=>{volume.image.data=new Uint8Array(data);volume.needsUpdate=true})
 const geometry=name=>{
 const g=new T.BufferGeometry()
 binary.load('assets/'+name+'.bin',data=>{
 let n=new Uint32Array(data,0,1)[0],offset=4
 for(let [k,size] of [['position',3],['normal',3],['uv',2]]){
 g.setAttribute(k,new T.BufferAttribute(new Float32Array(data,offset,n*size),size));offset+=n*size*4}
 g.setIndex(new T.BufferAttribute(new Uint16Array(data,offset),1))
 g.computeBoundingSphere()})
 return g}
 const foliage=geometry('foliage'),pillow=geometry('pillow')
 const day=load('sky'),dusk=load('golden'),waves=load('waves')
 const env=load('env',true);env.mapping=T.EquirectangularReflectionMapping;scene.environment=null
 const reflectTarget=new T.WebGLRenderTarget(384,240,{depthBuffer:true}),mirror=new T.PerspectiveCamera(),reflection=new T.Matrix4()
 const time={value:0},night={value:0},allWater=[]
 function shader(body){return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time,night,day:{value:day},dusk:{value:dusk},waves:{value:waves},reflected:{value:reflectTarget.texture},transform:{value:reflection}},vertexShader:`varying vec3 pos; void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,fragmentShader:`
 varying vec3 pos;uniform float night,time;uniform sampler2D day,dusk,waves,reflected;uniform mat4 transform;
 vec3 skyAt(vec3 d){
 vec2 uv=vec2(atan(d.x,d.z)*.159155+.628,asin(clamp(d.y,-1.,1.))*.31831+.5);
 vec3 a=textureLod(day,uv,0.).rgb;
 vec3 b=textureLod(dusk,uv,0.).rgb;
 float sun=length(d-normalize(vec3(-.125,.077,1.)));
 return mix(a*vec3(.88,.97,1.)+vec3(.0,.015,.055),b*vec3(1.12,.82,.75)+vec3(.05,.0,.04),night)+vec3(1.,.68,.27)*(.32*exp(-sun*9.)+1.55*(1.-smoothstep(.022,.024,sun)))*night;}
 void main(){vec3 d=normalize(pos-cameraPosition);
 ${body}}`})}
 const sky=new T.Mesh(new T.SphereGeometry(320,48,24),shader('gl_FragColor=vec4(skyAt(d),1.);'));scene.add(sky)
 const waterMat=shader(`float sea=1.-step(-.45,pos.y);
 vec2 p=pos.xz;float t=time*.038;
 vec2 ripple=texture2D(waves,p*.061+vec2(t,-t*.41)).rg+texture2D(waves,p.yx*.114-vec2(t*.63,t)).rg-1.;
 ripple+=.5*(texture2D(waves,p*.25+t*.37).rg-.5);
 vec3 n=normalize(vec3(ripple.x*(.16+sea*.12),1.,ripple.y*(.18+sea*.14)));
 vec3 r=reflect(d,n);vec3 skyCol=skyAt(r);float fres=pow(1.-max(0.,dot(-d,n)),3.);
 vec4 projected=transform*vec4(pos,1.);
 vec2 uv=projected.xy/projected.w*.5+.5;
 vec3 refl=texture2D(reflected,clamp(uv+ripple*.047,.001,.999)).rgb;
 vec3 shallow=mix(vec3(.068,.39,.375),vec3(.11,.585,.53),clamp(.54+.85*ripple.y,.0,1.));
 vec3 deep=mix(vec3(.035,.315,.34),vec3(.067,.23,.325),smoothstep(28.,80.,length(pos)));
 vec3 pool=mix(shallow*(1.-night*.62),mix(skyCol,pow(max(refl,vec3(.0)),vec3(.48)),smoothstep(7.,10.,cameraPosition.z)),.35+fres*.58);
 vec3 col=mix(pool,mix(deep*(1.-night*.57),skyCol,.16+fres*.78),sea);
 if(pos.y>.25)col=mix(shallow*(1.-night*.65),skyCol,.23+fres*.73);
 float spec=max(dot(r,normalize(vec3(-.125,.077,1.))),0.);
 col+=vec3(1.,.82,.54)*(pow(spec,650.)*.67+pow(spec,75.)*.16);
 gl_FragColor=vec4(col,1.);`)
 function group(parent=scene){let g=new T.Group();parent.add(g);return g}
 function water(g,x,y,z,w,d){
 let o=new T.Mesh(new T.PlaneGeometry(w,d),waterMat);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);g.add(o);allWater.push(o)}
 const tileMap=load('tilediff',true,7,1),tileN=load('tilenor_gl',false,7,1)
 const maps={foliage:load('foliagediff',true),pillow:load('pillowdiff',true),cotton:load('cottondiff',true),wood:load('graindiff',true),teak:load('teakdiff',true,3,3),rug:load('rugdiff',true,2),stone:load('stuccodiff',true,2),tile:tileMap}
 const normals={pillow:load('pillownor_gl'),foliage:load('foliagenor_gl'),wood:load('grainnor_gl'),teak:load('teaknor_gl',false,3,3),rug:load('rugnor_gl',false,2),linen:load('cottonnor_gl',false,2),stone:load('stucconor_gl',false,2),tile:tileN}
 
 function indirect(mat){
 mat.onBeforeCompile=code=>{
 Object.assign(code.uniforms,{baked:{value:volume},duskLevel:night})
 code.vertexShader='varying vec3 roomP; varying vec3 roomN; \n'+code.vertexShader.replace('#include <project_vertex>',`
 #include <project_vertex>
 vec3 wp=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);
 roomP=wp-vec3(sign(wp.x)*5.58,modelMatrix[3].y,0.);
 roomN=normalize(transformedNormal*mat3(viewMatrix));`)
 code.fragmentShader='varying vec3 roomP; varying vec3 roomN;uniform highp sampler3D baked; uniform float duskLevel;\n'+code.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 uvw=(roomP+normalize(roomN)*.078+vec3(5.8,.15,6.35))/vec3(11.6,4.4,10.8);
 vec3 field=texture(baked,clamp(uvw,0.,1.)).rgb;
 float ao=mix(.26,1.,smoothstep(.17,1.,field.r));
 float ambient=field.b*ao;
 outgoingLight=outgoingLight*ambient+diffuseColor.rgb*vec3(1.,.54,.26)*(field.g*2.1)*ao*(1.+duskLevel*.42);
 #include <opaque_fragment>`)
 }
 return mat}
 function material(color,kind){
 if(kind==='lit')return new T.MeshBasicMaterial({color,toneMapped:false})
 let c=new T.Color(color),metal=color===gold
 if(kind==='wood')c.setScalar(color===wood?2.15:color===oak?3.25:1.03)
 if(kind==='teak')c.setScalar(1.05)
 if(kind==='stone')c.setRGB(2.6,2.53,2.43)
 if(kind==='tile')c.setScalar(.81)
 const mat=new T.MeshPhongMaterial({color:c,map:maps[kind]||null,normalMap:normals[kind]||null,shininess:metal?80:kind==='teak'?32:14,specular:metal?0xc4a475:kind==='teak'?0x454136:0x111111,side:['leaf','foliage'].includes(kind)?T.DoubleSide:T.FrontSide})
 if(kind==='pillow')mat.color.setScalar(1.18)
 if(kind==='foliage')mat.color.setScalar(1.36)
 if(kind==='linen')mat.normalScale.setScalar(.32)
 if(kind==='rug')mat.normalScale.setScalar(.5)
 return mat
 }

 function texture(kind){
 let el=document.createElement('canvas');el.width=el.height=512
 let c=el.getContext('2d');c.fillStyle='white';c.fillRect(0,0,512,512)
 if(kind==='shadow'){let grad=c.createRadialGradient(256,256,10,256,256,256);grad.addColorStop(0,'#130700ad');grad.addColorStop(.67,'#1f100854');grad.addColorStop(1,'#23150300');c.clearRect(0,0,512,512);c.fillStyle=grad;c.fillRect(0,0,512,512)}
 else if(kind==='wood')for(let j=0;j<2200;j++){let x=rnd()*512,y=rnd()*512;c.fillStyle='rgba(42,13,4,'+rnd()*.17+')';c.fillRect(x,y,10+rnd()*265,.4+rnd()*2)}
 else for(let j=0;j<50000;j++){c.fillStyle='rgba(65,44,25,'+rnd()*.17+')';c.fillRect(rnd()*512,rnd()*512,2,2)}
 let tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;return tex}
 const ao=new T.MeshBasicMaterial({transparent:true,map:texture('shadow'),depthWrite:false})
 const cube=new T.BoxGeometry(),soft=new RoundedBoxGeometry(1,1,1,1,.14),cyl=new T.CylinderGeometry(.5,.5,1,12),ball=new T.SphereGeometry(.5,8,6),plane=new T.PlaneGeometry(),tmp=new T.Object3D(),batches=new Map(),mats={}
 const wood=0x915436,oak=0xd5a16f,ebony=0x49281c,white=0xfff5dc,gold=0xc8904d
 function shape(g,color,x,y,z,w,h,d,geo=cube,ry=0,rz=0,rx=0,kind=''){
 if(!kind)kind=[wood,oak,ebony].includes(color)?'wood':color===white?'linen':''
 const room=g.userData.suite&&kind!=='lit'&&color!==ao
 let mat=color===ao?ao:(mats[color+kind+room]??=room?indirect(material(color,kind)):material(color,kind))
 let key=g.id+'_'+mat.id+'_'+geo.id
 if(!batches.has(key))batches.set(key,{g,geo,mat,ms:[]})
 tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.updateMatrix();batches.get(key).ms.push(tmp.matrix.clone())
 }
 function shade(g,x,y,z,w,d){shape(g,ao,x,y+.012,z,w,d,1,plane,0,0,-Math.PI/2)}
 const cloth=(throwOnly=false)=>{
 const mesh=new T.PlaneGeometry(1,1,88,54),p=mesh.attributes.position
 for(let j=0;j<p.count;j++){
 const u=p.getX(j),v=p.getY(j),z=v*(throwOnly?1.04:3.48)+(throwOnly?.71:0),a=Math.abs(u)*4.67,
 drop=Math.max(0,a-1.685),amount=Math.min(1,drop*4.3),
 fold=.019*Math.cos(18*u+6*z)+.019*Math.cos(51*u-3*z)+.013*Math.sin(94*u+8*z)*Math.cos(4*z-10*u)+.018*Math.sin(4*u+11*z)
 const x=Math.sign(u)*(Math.min(1.685,a)+.175*(1-Math.exp(-9*drop))+amount*(.038*Math.sin(13*z)+.024*Math.cos(24*z))+(throwOnly?.034:0))
 const front=Math.max(0,z-1.22)
 const h=fold*.72+.016*Math.sin(5*u-4*z)-Math.sqrt(drop*drop*.64+front*front*1.4)
 p.setXYZ(j,x,h,Math.min(z,1.22)+.252*(1-Math.exp(-9*front))+.024*Math.sin(29*u))}
 mesh.computeVertexNormals()
 const material=indirect(new T.MeshPhongMaterial({side:T.DoubleSide,color:throwOnly?0x546554:0xfff8ea,normalMap:normals.linen,normalScale:new T.Vector2(.67,.67)}))
 let obj=new T.Mesh(mesh,material);obj.castShadow=false;obj.receiveShadow=true;return obj}
  const cushion=new T.SphereGeometry(.5,16,12)
 const cp=cushion.attributes.position
 for(let j=0;j<cp.count;j++){const x=cp.getX(j),y=cp.getY(j),z=cp.getZ(j),f=n=>Math.sign(n)*.5*Math.pow(Math.abs(n*2),.61)
 cp.setXYZ(j,f(x),f(y),f(z)*(1+.08*Math.sin(x*25)*Math.pow(y*2,4)))}
 cushion.computeVertexNormals()
 const grounds=group()
 water(grounds,0,-.78,0,450,450)
 shape(grounds,0xcbb997,0,-.87,-6,93,.45,75,cyl,0,0,0,'linen')
 shape(grounds,white,0,-.48,4,45,.55,35,cube,0,0,0,'stone')
 shape(grounds,0xc39669,0,-.17,0,37,.3,9)
 for(let j=0;j<5;j++)shape(grounds,white,0,-.21-j*.112,21.5+j*.56,35,.23,.62)
 water(grounds,0,-.045,14.5,30,11)
 for(let x of [-15.1,15.1])shape(grounds,white,x,-.11,14.5,.24,.24,11.4)
 for(let z of [8.94,20.06])shape(grounds,white,0,-.11,z,30,.24,.22)
 function plant(g,x,y,z,r){
 shape(g,0xe0c39b,x,y+.38*r,z,.74*r,.77*r,.74*r,cyl)
 shape(g,ebony,x,y+.78*r,z,.68*r,.04,.68*r,cyl);shade(g,x,y,z,1.3*r,1.3*r)
 if(z<1){shape(g,white,x,y+.72*r,z,r*1.86,r*2.29,r*1.86,foliage,rnd()*6,0,0,'foliage')}
 else for(let j=0;j<8;j++){let a=2.4*j;shape(g,j%2?0x284f21:0x637434,x+Math.sin(a)*r*.17,y+.79*r,z+Math.cos(a)*r*.17,.65*r,r*1.36,r*1.01,leaf,a,0,-.33-rnd()*.78,'leaf')}
 }
 function chair(g,x,y,z){
 shape(g,wood,x,y+.18,z,.83,.19,2.1);shape(g,white,x,y+.34,z,.81,.18,2.06,soft);shape(g,white,x,y+.56,z-.73,.81,.22,.72,soft,0,0,.53)
 shape(g,0x437d78,x,y+.44,z+.54,.83,.04,.45);shade(g,x,y,z,1.55,3.25)}
 for(let x of [-13,-.5,13]){
 for(let s of [-1,1])chair(grounds,x+s*.95,-.2,6.68)
 shape(grounds,wood,x,1.02,6,.061,2.44,.061,cyl)
 for(let j=0;j<12;j++){let a=j*.5236;shape(grounds,wood,x+.75*Math.sin(a),2.344,6+.75*Math.cos(a),.026,.028,1.72,cube,a,0,.46)}
 shape(grounds,white,x,2.36,6,3.15,.86,3.5,new T.ConeGeometry(.5,1,12));shape(grounds,wood,x,2.82,6,.086,.124,.086,cyl)
 }
 // Curved palm fronds split into individual drooping leaflets
 const leaf=new T.BufferGeometry(),verts=[]
 for(let j=0;j<18;j++)for(let s of [-1,1]){
 let t=j/18,v=(j+.71+rnd()*.28)/18,f=a=>a*.69-a*a*.93,w=(.085+rnd()*.045)*Math.sin(Math.PI*(t+.07)*.93)
 let a=[0,f(t),t],b=[0,f(v),v],c=[w*s,f(t)-w,t+.087],d=[w*s,f(v)-w,v+.075];verts.push(...a,...b,...c,...c,...b,...d)}
 leaf.setAttribute('position',new T.Float32BufferAttribute(verts,3));leaf.computeVertexNormals()
 function palm(x,z,h){
 let lean=rnd()-.5
 for(let j=0;j<14;j++){let t=j/14;shape(grounds,0x594836,x+lean*t*h*.27,t*h,z,.44-.17*t,h*.094,.44-.17*t,cyl,0,-lean*.25,0,'wood')}
 for(let j=0;j<14;j++){let r=(.24+rnd()*.125)*h;shape(grounds,[0x233d21,0x4b672f,0x596d29][j%3],x+lean*h*.27,h*.97,z,r,r,r,leaf,j*2.4,0,.48-j*.065,'leaf')}
 shade(grounds,x,-.2,z,4,3)}
 for(let s of [-1,1]){for(let j=0;j<12;j++)palm(s*(15+rnd()*8),rnd()*11-3,6+rnd()*7);palm(12.6*s,4,8.5);palm(s*23,21,10)}
 for(let j=0;j<26;j++)palm(rnd()*70-35,-17-rnd()*12,11+rnd()*12)
 for(let side of [-1,1])for(let j=0;j<28;j++){
 let x=side*(38+rnd()*74),z=73+rnd()*35,y=3+Math.abs(x)*.23+rnd()*7
 shape(grounds,j%2?0x364b3b:0x244139,x,-5,z,11+rnd()*18,y,22,ball)}
 for(let j=0;j<4;j++){
 const x=j*17-24,z=58+j*9
 shape(grounds,0x50362a,x,-.71,z,4.6,.66,1.5,ball)
 shape(grounds,white,x,.76,z,.052,3.06,.052,cyl)
 shape(grounds,0xdeb478,x,.9,z,2.5,.08,1.41)}
 
 const balustrade=new T.MeshPhongMaterial({color:0x93bcbb,specular:0xf2e8c8,transparent:true,opacity:.145,depthWrite:false,side:T.DoubleSide})
 const floors=[],drapes=[],lights=[],decor=[],details=[],accents=[],beds=[],installations=[]
 for(let i=0;i<6;i++){
 const floor=group();floor.userData.suite=true;floors.push(floor);floor.position.x=bay(i)
 const b=(...args)=>shape(floor,...args),accent=[0x435548,0x8e462d,0x607b72,0x947446,0x7a3d32,0x354454][i]
 b(white,0,-.23,-1,11.16,.43,10.6,cube,0,0,0,'stone');b(ebony,0,-.36,4.32,11.16,.13,.1)
 b(0xffd899,0,-.28,4.34,11.16,.022,.026,cube,0,0,0,'lit')
 b(oak,0,0,-1,11.12,.04,10.55,cube,0,0,0,'teak')
 b(white,0,1.98,-6.05,11.16,4,.2)
 b(wood,0,3.914,-2.98,11.12,.09,6.19)
 b(wood,0,3.945,2.15,11.17,.09,4.42)
 // Timber soffits, plaster portal and recessed sliding glass
 for(let j=0;j<15;j++)b(ebony,0,3.844,.13+j*.287,10.6,.042,.028)
 for(let side of [-1,1]){
 b(white,5.14*side,1.9,4.08,.43,3.91,.53,cube,0,0,0,'stone')
 b(wood,5.14*side,.25,4.08,.5,.5,.6)
 b(wood,5.14*side,3.42,4.08,.51,.16,.6)
 b(ebony,side*3.92,1.846,.07,.053,3.7,.09)
 b(ebony,side*4.26,1.846,.22,.051,3.7,.09)
 for(let y of [.075,3.645])b(ebony,side*4.6,y,.09,1.35,.055,.08)
 b(gold,side*3.99,1.3,.151,.032,.48,.033)
 for(let j=0;j<4;j++)b(wood,side*5.257,.34+j*.87,-2.64,.09,.04,4.36)
 for(let j=0;j<4;j++)b(wood,side*5.28,1.91,-4.78+j*1.45,.095,3.74,.06)
 }
 b(white,0,3.65,4.09,10.72,.34,.54,cube,0,0,0,'stone')
 if(i%3!==0){
 const rail=i%3===2?2.04:0,len=i%3===2?5.7:9.88
 const glass=new T.Mesh(new T.PlaneGeometry(len,.99),balustrade);glass.position.set(rail,.55,4.14);floor.add(glass)
 b(ebony,rail,1.05,4.14,len,.043,.068)
 b(wood,rail,.065,4.14,len,.07,.09)
 for(let j=0;j<=4;j++)b(gold,rail-len*.5+len*j/4,.54,4.14,.024,1.03,.04)}
 for(let j=0;j<3;j++){
 const z=-4.09+j*1.45
 b(ebony,-5.16,1.966,z,.09,1.54,1.085)
 b(white,-5.106,1.966,z,.025,1.445,1.014)
 b(accent,-5.08,1.966,z,.028,1.26,.836)
 for(let k=0;k<15;k++)b(oak,-5.049,1.862+.26*Math.sin(k*.419),z+.153*Math.cos(k*.419),.019,.445,.048,ball,0,0,k*.419)}
 
 for(let sx of [-1,1]){
 b(0xffcd88,sx*5.26,3.66,-3.15,.064,.045,5.84,cube,0,0,0,'lit')
 for(let h=0;h<8;h++)b(ebony,sx*5.32,1.89,-5.94+h*.156,.052,3.78,.05)
 for(let j=0;j<3;j++)b(0xffd599,sx*3.72,3.703,-1.33-j*1.74,.14,.05,.14,cyl,0,0,0,'lit')}
 for(let s of [-1,1]){
 b(white,s*5.49,1.96,-2.77,.24,4,6.5,cube,0,0,0,'stone')
 b(wood,s*5.38,1.95,.22,.31,3.97,.34)
 b(wood,s*5.38,1.95,4,.31,3.97,.34)
 if((i<3&&s===-1)||(i>=3&&s===1)){
 b(white,s*6.95,1.91,-.95,2.77,3.89,10.5,cube,0,0,0,'stone')
 for(let j=0;j<17;j++)b(wood,s*(5.6+j*.167),1.94,4.32,.095,4.32,.18)
 for(let j=0;j<3;j++)plant(floor,s*(5.89+j*.66),-.03,4.76,.88)
 b(wood,s*6.91,-.21,4.82,2.84,.5,.94)}
  for(let j=0;j<9;j++)b(wood,5.38*s,2,1+j*.33,.17,4,.115)
 // Operable folded curtains
 let drape=group(floor);drapes.push({drape,s,i});drape.position.set(s*5.28,0,-.08)
 const curtain=new T.PlaneGeometry(5.32,3.82,146,7)
 const attr=curtain.attributes.position
 for(let n=0;n<attr.count;n++){let x=attr.getX(n),y=attr.getY(n);attr.setZ(n,.091*Math.cos(x*36.2+.13*y)+.038*Math.sin(x*18+y*.4));attr.setY(n,y+.017*Math.sin(x*15))}
 curtain.computeVertexNormals()
 const fabric=new T.Mesh(curtain,new T.MeshPhongMaterial({color:0xf8ecda,normalMap:normals.linen,side:T.DoubleSide}))
 fabric.position.set(-s*2.66,1.95,0);drape.add(fabric)
 b(ebony,s*4.66,1.97,-.4,.09,3.93,.13)
 b(wood,s*2.78,3.74,-.38,5.5,.34,.25)
 }
 for(let j=0;j<38;j++)b(wood,-5.28+j*.285,3.82,-2.98,.25,.1,5.96)
 for(let j=0;j<9;j++)b(ebony,0,3.73,-5.94+j*1.15,11,.17,.11)
 for(let j=0;j<49;j++)b(j%3?wood:oak,-5.23+j*.135,1.94,-5.86,.108,3.92,.18)
 b(ebony,-2.18,1,-5.64,5.95,2,.17);b(0xffda89,-2.18,2,-5.53,5.95,.045,.05,cube,0,0,0,'lit')
 b(0xc7ad82,-2.16,.04,-3.57,5.45,.032,4.77,cube,0,0,0,'linen')
 for(let s of [-1,1])b(accent,-2.16,.06,-3.57+s*2.15,5.45,.014,.036)
 shade(floor,-2.15,.06,-3.93,5.44,5.15)
 const bed=group(floor),fixed=b
 beds.push(bed);bed.userData.suite=true
 {
 const b=(...a)=>shape(bed,...a)
 b(ebony,-2.15,.31,-3.97,3.55,.48,3.18,soft)
 b(white,-2.15,.68,-3.94,3.51,.41,3.15,soft);const quilt=cloth(),throwRug=cloth(true);quilt.position.set(-2.15,1.027,-3.72);throwRug.position.set(-2.15,1.063,-3.72)
 decor.push([throwRug,accent]);throwRug.material.color.setHex(accent);bed.add(quilt,throwRug)
 for(let j=0;j<5;j++)shade(floor,-2.15,.069,-4.14+j*.49,5.35,2.37)
 
 for(let s of [-1,1]){
 let x=-2.15+s*2.37
 b(white,-2.15+s*.81,1.34,-5.1,1.63,.97,.51,pillow,.07*s,0,-.14,'linen')
 b(accent,-2.15+s*.61,1.31,-4.57,.96,.73,.48,pillow,.09*s,.14*s,-.19,'linen')
 fixed(wood,x,.49,-5,.95,.85,.84,soft);fixed(gold,x,.61,-4.56,.25,.04,.05)
 fixed(ebony,x,3.11,-4.98,.024,1.55,.024,cyl)
 fixed(0xffdeab,x,2.24,-4.98,.44,.46,.44,ball,0,0,0,'lit')
 for(let j=0;j<28;j++)fixed(wood,x+Math.cos(j*.2244)*.35,2.26,-4.98+Math.sin(j*.2244)*.35,.015,.64,.015)
 for(let j=0;j<8;j++)fixed(wood,x,1.955+.087*j,-4.98,.726,.014,.726,cyl)
 for(let h of [1.92,2.6])fixed(gold,x,h,-4.98,.73,.044,.73,cyl)
 fixed(0x827969,x,1.184,-5,.357,.421,.357,ball);fixed(0x827969,x,1.396,-5,.157,.158,.157,cyl)
 for(let k=0;k<6;k++)fixed(0x6e7137,x+Math.sin(2.4*k)*.09,1.56,-4.98+.085*Math.cos(2.4*k),.076,.39,.026,ball,2.4*k,.62)
 }
 for(let j=0;j<3;j++){
 const x=-2.15+(j-1)*1.28
 fixed(gold,x,2.85,-5.68,1.12,1.37,.06)
 fixed(white,x,2.85,-5.63,1.08,1.33,.06)
 fixed(0x634839,x,2.85,-5.58,.9,1.15,.045,cube,0,0,0,'wood')
 for(let k=0;k<13;k++)fixed(gold,x+.12*Math.sin(k*.38),2.53+.05*k,-5.54,.024,.37,.024,cyl,0,k%2?.92:-.92)}
 for(let side of [-1,1]){
 b(0xf6eee2,-2.15+side*.76,1.27,-4.83,1.46,.67,.52,pillow,0,0,-.21,'linen')
 for(let j=0;j<3;j++)b(j===1?accent:white,-2.15+side*2.37,.94+j*.045,-4.82,.45,.036,.29,cube,j*.11)
 shade(floor,-2.15+side*2.37,.071,-5,1.89,1.84)}
 b(0xc09a64,-2.15,1.29,-4.15,1.18,.53,.45,pillow,.06,0,-.13,'linen')
 b(wood,-2.15,.36,-1.61,2.99,.11,.62,soft);for(let dx of [-1,1])b(wood,-2.15+dx*1.28,.23,-1.61,.11,.37,.54)
 b(0xdcc5a3,-2.15,.49,-1.61,3.04,.19,.67,soft,0,0,0,'linen')
 shade(bed,-2.15,.072,-1.75,4.2,1.48)
 if(i===4||i===5){
 for(let x of [-4.04,-.27])for(let z of [-5.38,-2.46])b(wood,x,1.64,z,.094,3.19,.094)
 for(let x of [-4.04,-.27])b(wood,x,3.21,-3.92,.13,.14,3.11)
 for(let z of [-5.38,-2.46])b(wood,-2.15,3.21,z,3.92,.14,.14)}
 }
 if(i===3||i===4){
 b(wood,-1.9,.6,2.13,3.6,.21,1.34,soft)
 b(white,-1.9,.82,2.13,3.5,.25,1.32,soft)
 for(let x of [-3.46,-.34])for(let z of [1.61,2.65])b(oak,x,2.25,z,.049,3.31,.049,cyl)
 for(let j=0;j<4;j++)b(accent,-3.1+j*.8,1.17,1.65,.81,.65,.34,cushion)}
 
 // A separate architectural feature for each room number.
 for(let k=0;k<3;k++){
 const n=i+6*k, feature=group(floor);feature.userData.suite=true;installations[n]=feature
 const put=(...a)=>shape(feature,...a)
 const palette=[0x4d6950,0x977852,0xedd9b3,0x384a32,0x552c2b,0xdba275,0x395344,0xc08e76,0x303738,0x265978,0x7a4233,0x845538,0xc28a69,0x293935,0x264d81,0x694637,0x203557,0x176562]
 const color=palette[n]
 const screen=(x,y,z,w,h,tone)=>put(tone,x,y,z,w,h,.074,soft)
 screen(-2.15,2.69,-5.305,4.13,1.698,color)
 const ring=(x,y,z,r,c)=>put(c,x,y,z,r,.057,r,cyl,0,0,1.571)
 const arch=(x,y,r,c)=>{for(let j=0;j<=32;j++){
 const a=Math.PI*j/32
 put(c,x+r*Math.cos(a),y+r*Math.sin(a),-5.177,.124,r*.115,.106,cube,0,a)
 }}
 const panel=(x,count,sx)=>{for(let j=0;j<count;j++)screen(x+.117*j,2.65,-5.211,sx,1.57,wood)}
 if(n===0){arch(-2.15,2.02,1.38,oak);for(let j=0;j<11;j++)put(oak,-2.15+.65*Math.cos(j*.314),2.02+.65*Math.sin(j*.314),-5.19,1.3,.032,.05,cube,0,j*.314)}
 if(n===1){for(let j=0;j<10;j++){put(wood,3.5,.28+.26*j,-.81-.36*j,1.15,.11,.38);put(ebony,3,.63+.26*j,-.81-.36*j,.034,.8,.032)}panel(-3.92,31,.065)}
 if(n===2){ring(-2.15,2.67,-5.21,1.51,0xc6a886);ring(-2.15,2.67,-5.14,1.29,0xebd4ad);put(gold,-2.15,2.25,-5.04,1.06,.036,.28);put(wood,-2.15,2.458,-5.04,.35,.39,.32,ball)}
 if(n===3){for(let side of [-1,1]){const x=-2.15+side*.985;arch(x,2.46,.83,oak);for(let j=0;j<8;j++)screen(x,2.1+j*.082,-5.16,1.49,.056,0x91a476)}}
 if(n===4||n===10||n===16){for(let side of [-1,1])for(let j=0;j<14;j++){put(n===16?0x243647:n===10?0xfdf0ca:0xf2e6cf,-2.15+side*(1.85-.027*j),1.7,-2.49+.03*Math.cos(j*1.47),.058,2.98,.077,cyl,0,side*.009*j)}}
 if(n===4){for(let j=0;j<11;j++)ring(-3.78+j*.322,2.67,-5.22,.259,gold)}
 if(n===5){for(let j=0;j<3;j++)put(0xffbd71,-3.5,3.22-.28*j,-3.68,1.06-.193*j,.076,1.06-.193*j,cyl,0,0,0,'lit');put(wood,-2.15,.3,-3.9,4.34,.46,4.14,cyl)}
 if(n===6){for(let j=0;j<7;j++){plant(feature,-4.8+j*.91,2.64+Math.sin(j)*.22,-.71,.71);put(wood,-4.8+j*.91,3.29,-.71,.023,1.17,.023,cyl)}panel(-3.92,30,.05)}
 if(n===7){for(let j=0;j<7;j++)arch(-3.87+j*.57,2.87,.29,white);for(let j=0;j<6;j++)screen(-3.6+j*.57,2.38,-5.17,.085,.87,white)}
 if(n===8){put(0x343638,-5.005,1.92,-3.15,.089,3.68,4.82);for(let j=0;j<4;j++)screen(-3.59+j*.966,2.73,-5.18,.86,1.29,0x58554c)}
 if(n===9){for(let j=0;j<3;j++){let x=-3.4+j*1.26;screen(x,2.73,-5.217,1.04,1.4,0x376b8b);for(let k=0;k<12;k++)screen(x,2.183+k*.1,-5.147,.896,.062,0x7598a9)}}
 if(n===10){for(let j=0;j<4;j++)arch(-3.65+j,2.46,.49,gold)}
 if(n===11){for(let j=0;j<9;j++)for(let d of [-1,1])put(oak,-2.15+d*1.48,3.31,-5.109+j*.49,3.18,.108,.104,cube,0,-d*.28);panel(-3.9,31,.098)}
 if(n===12){for(let j=0;j<3;j++){let x=-3.47+j*1.32;arch(x,2.7,.57,0xefd1a2);screen(x,2.392,-5.161,.97,.044,oak);put(gold,x,2.54,-5.124,.212,.28,.23,ball)}}
 if(n===13){for(let j=0;j<12;j++)put(0x33493a,-5,1.88,-5.3+.38*j,.099,3.687,.23);for(let x of [-3.1,-2.2,-1.3])plant(feature,x,2.022,-5.08,.87)}
 if(n===14){for(let side of [-1,1]){const x=-2.15+side*.92;arch(x,2.55,.75,white);for(let j=0;j<6;j++)screen(x,2.29+j*.114,-5.17,1.21,.046,white)}}
 if(n===15){for(let j=0;j<3;j++){let x=-3.48+j*1.33;arch(x,2.7,.62,gold);for(let y=0;y<4;y++)for(let k=0;k<5;k++)screen(x-.42+k*.21,2.16+y*.19,-5.16,.167,.15,[0xa74432,0x245953,0xd49b31,0x235c77][(k+y)%4])}}
 if(n===16){for(let j=0;j<7;j++)ring(-3.37+j*.404,2.55+Math.sin(j)*.36,-5.16,.29,gold)}
 if(n===17){for(let j=0;j<9;j++)arch(-3.95+.45*j,2.59+.64*Math.sin(j*.393),.226,gold);for(let j=0;j<5;j++)ring(-3.43+j*.64,2.41,-5.136,.19,gold)}
 }
 // Bathroom wall, mirrored vanity and seating
 b(wood,3.26,1.9,-5.82,4.21,3.81,.17)
 b(gold,3.2,2.29,-5.67,2.01,.12,2.01,cyl,0,0,1.57)
 b(0x658588,3.2,2.29,-5.57,1.91,.12,1.91,cyl,0,0,1.57)
 b(white,3.24,.96,-5.29,3.75,.17,.96);b(white,3.24,1.11,-5.26,1.08,.23,.77,cyl);b(gold,3.84,1.28,-5.41,.062,.51,.062,cyl)
 b(wood,4.77,.39,-2.53,1.08,.48,3.13);b(white,4.7,.68,-2.53,1.18,.29,3.14,soft);b(white,5.13,1.03,-2.53,.39,.92,3.13,soft)
 for(let j=0;j<3;j++)b(accent,4.81,1.1,-3.5+j,.42,.72,.77,cushion,0,.21)
 b(ebony,3.14,.35,-2.39,1.01,.62,1.01,cyl);b(oak,3.14,.69,-2.39,1.41,.1,1.41,cyl);shade(floor,3.14,.035,-2.39,2.23,2.23)
 const hospitality=group(floor),palm=group(floor),court=group(floor),plain=group(floor)
 for(let part of [hospitality,palm,court,plain])part.userData.suite=true
 details.push({hospitality,palm,court,plain})
 shape(plain,white,3.14,.9,-2.39,.29,.32,.29,cyl)
 // Table setting after an in-room dining delivery
 const serve=(...args)=>shape(hospitality,...args)
 serve(ebony,3.14,.78,-2.39,.93,.067,.79,soft)
 serve(oak,3.14,.814,-2.39,.872,.02,.731,soft)
 for(let d of [-1,1]){
 const x=3.14+d*.206
 serve(white,x,.843,-2.59,.327,.031,.305,cyl)
 serve(white,x,.939,-2.59,.193,.163,.193,cyl)
 serve(0x8d5131,x,1.023,-2.59,.17,.006,.17,cyl)
 serve(white,x+d*.107,.94,-2.59,.096,.101,.04,ball)
 serve(white,x,.845,-2.196,.312,.037,.302,cyl)
 for(let k=0;k<3;k++)serve(0xc78234,x+.034*k-.04,.887+.031*k,-2.182,.16,.056,.14,cyl)
 serve(gold,3.14+d*.38,.847,-2.24,.019,.02,.269)
 }
 // Wing-specific millwork, wall patterns and furnishings
 const pa=(...args)=>shape(palm,...args),co=(...args)=>shape(court,...args)
 pa(0x203f38,-2.15,1.28,-5.43,4.07,1.25,.08,soft)
 for(let j=0;j<19;j++)pa(0x486955,-4.029+j*.209,1.29,-5.358,.198,1.22,.078,soft)
 pa(gold,-2.15,1.92,-5.37,4.08,.03,.09)
 for(let d of [-1,1]){
 pa(gold,-2.15+d*1.52,.595,-1.61,.039,.035,.685)
 pa(wood,4.95,1.97+d*.422,-2.44,.62,.065,3.11)
 for(let k=0;k<11;k++)pa([0x947546,0x39564a,0x813929][k%3],4.96,2.164+d*.422,-3.5+k*.084,.29,.315+.04*Math.sin(k),.074)
 co(wood,-2.15+d*2.04,1.89,-5.432,.06,3.44,.071)
 }
 co(0x253d51,-2.15,2.682,-5.445,4.02,1.59,.072)
 co(gold,-2.15,2.679,-5.38,1.27,.043,1.27,cyl,0,0,1.571)
 co(0x183445,-2.15,2.679,-5.34,1.19,.048,1.19,cyl,0,0,1.571)
 const petals=9+i
 for(let k=0;k<petals;k++){
 let a=k*Math.PI*2/petals
 co(gold,-2.15+.279*Math.cos(a),2.679+.279*Math.sin(a),-5.293,.412,.101,.057,ball,0,a)
 }
 co(gold,-2.15,2.679,-5.283,.142,.142,.042,ball)
 for(let j=0;j<9;j++)for(let side of [-1,1])co(0x977e54,-2.15+side*(.87+j*.118),2.671,-5.377,.018,.84+.49*Math.cos(j*.76),.028)
 co(0x254058,-2.15,.596,-1.61,3.025,.071,.673,soft)
 
 plant(floor,4.36,.04,-.58,1.32);plant(floor,-4.55,.04,-.8,1.12)
 for(let j=0;j<2;j++)chair(floor,2.36+j*1.27,.022,2.36)
 if(i%3===2){b(white,-2,.27,2.45,5.87,.49,3.43,cube,0,0,0,'stone')
 b(0x29615b,-2,.29,4.174,5.68,.39,.017)
 b(0xc4ae89,-2,.5,4.173,5.95,.056,.099)
 water(floor,-2,.53,2.45,5.6,3.19)}
 if(i===1){b(white,-1.82,.52,2.47,3.34,1,1.92,cyl);b(0x79cfc8,-1.82,1.025,2.47,3.02,.02,1.6,cyl);b(gold,-3.53,.72,2.48,.1,1.45,.1,cyl);b(gold,-3.29,1.42,2.48,.54,.1,.1)}
 if(!i){for(let j=0;j<5;j++)plant(floor,-4.61+j*.91,.04,3.6,1.1+rnd()*.45);b(wood,-2,.35,1.82,3.8,.62,1.8);b(white,-2,.74,1.82,3.8,.24,1.8,soft)}
 
 }
 // Reception and restaurant on opposite sides of the pool.
 const pavilions=[],team=[]
 const faces=loader.load('assets/arrival.webp')
 faces.colorSpace=T.SRGBColorSpace
 const orb=new T.SphereGeometry(.5,16,12)
 function tailor(g,color,profile){
 const mesh=new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),32)
 const p=mesh.attributes.position
 for(let i=0;i<p.count;i++){
 const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
 p.setZ(i,.68*z+.005*Math.sin(35*x+3*y)+.004*Math.sin(94*y+14*x))
 }
 mesh.computeVertexNormals()
 shape(g,color,0,0,0,1,1,1,mesh)
 }
 for(let n=0;n<2;n++){
 const lobby=group();pavilions.push(lobby);lobby.position.set(n?19:-19,-.18,14)
 const add=(...a)=>shape(lobby,...a)
 add(wood,0,0,0,7.55,.18,9,cube,0,0,0,'teak')
 add(wood,0,3.85,0,8.1,.27,9.25)
 add(white,0,1.97,-4.26,7.5,3.93,.22,cube,0,0,0,'stone')
 for(let s of [-1,1]){
 for(let z of [-3.8,.3,4.12]){add(ebony,3.46*s,1.88,z,.25,3.85,.25);add(gold,3.46*s,.47,z,.28,.06,.28)}
 plant(lobby,s*2.76,.11,-2.93,1.42)
 for(let j=0;j<17;j++)add(wood,s*(1.15+j*.12),1.93,-4.1,.066,3.74,.14)
 for(let z of [-2.23,1.7]){add(ebony,1.83*s,3.37,z,.027,.97,.027,cyl);add(0xffd194,1.83*s,2.88,z,.57,.42,.57,ball,0,0,0,'lit')
 for(let j=0;j<20;j++)add(wood,1.83*s+.34*Math.cos(j*.314),2.88,z+.34*Math.sin(j*.314),.024,.51,.024,cyl)}
 }
 for(let j=0;j<24;j++)add(wood,-3.5+j*.3,3.67,0,.08,.14,8.9)
 add(gold,0,2.25,-4.075,1.12,.1,1.12,cyl,0,0,1.57)
 add(0x174a3c,0,2.25,-4,1.05,.11,1.05,cyl,0,0,1.57)
 for(let j=0;j<19;j++)add(gold,0,1.97+j*.027,-3.927,.3+.35*Math.sin(j*.165),.009,.02)
 if(!n){
 add(wood,0,.63,-1.25,4.44,1.13,.89)
 for(let j=0;j<72;j++)add(ebony,-2.16+j*.061,.59,-.794,.033,.97,.055)
 add(white,0,1.22,-1.25,4.64,.12,1.04,cube,0,0,0,'stone')
 add(gold,0,1.115,-.758,4.46,.04,.055)
 add(0x1c2625,.94,1.48,-1.22,.71,.44,.042,cube,0,0,-.12)
 add(0x1c2625,.94,1.29,-1,.71,.03,.49)
 add(gold,-.87,1.34,-.98,.2,.14,.2,ball);plant(lobby,1.86,1.29,-1.25,.42)
 add(white,0,1.29,-1.04,.46,.024,.29,cube,.14)
 }else{
 for(let s of [-1,1])for(let z of [-1.99,.76,3.19]){
 let x=s*2
 add(ebony,x,.54,z,.21,.91,.21,cyl);add(oak,x,1,z,1.52,.085,1.52,cyl)
 for(let d of [-1,1]){
 add(wood,x,.35,z+d*.95,.6,.55,.58,soft);add(white,x,.66,z+d*.95,.61,.13,.58,soft);add(wood,x,.94,z+d*1.195,.61,.71,.086,soft)
 add(white,x,1.06,z+d*.48,.39,.044,.39,cyl);add(gold,x+.26,1.064,z+d*.45,.02,.02,.26)
 add(0xcc9956,x,1.097,z+d*.48,.22,.07,.22,ball)}
 add(0x284530,x,1.19,z,.14,.33,.14,cyl);add(0xffbc84,x,1.4,z,.18,.16,.18,ball)}
 }
 const human=group(lobby),skin=n?0x95543a:0xbb7954,hair=0x211611,uniform=n?0xeee7d6:0xf1d7aa
 const person=(...a)=>shape(human,...a)
 const face=group(human);face.position.y=1.674
 person(skin,0,1.542,0,.114,.176,.116,cyl)
 const head=new T.SphereGeometry(1,48,32),pt=head.attributes.position
 for(let i=0;i<pt.count;i++){
 let x=pt.getX(i),y=pt.getY(i),z=pt.getZ(i),k=Math.min(1,1+y*.23)
 let nose=Math.exp(-52*x*x-14*(y+.2)**2)*.024
 let ax=n?372:132,ay=n?47:54
 head.attributes.uv.setXY(i,(ax+x*(n?18:21)+y*(n?-4:3))/512,1-(ay-y*(n?28:32)+x*(n?-4:3))/512)
 pt.setXYZ(i,x*.106*k,y*.139,z*.112+(z>0?nose:0)+.017*Math.max(0,-y))
 }
 head.computeVertexNormals()
 face.add(new T.Mesh(head,new T.MeshBasicMaterial({map:faces,toneMapped:false})))
 shape(face,hair,0,.077,-.029,.224,.154,.204,orb)
 shape(face,hair,0,.018,-.066,.212,.199,.13,orb)
 if(!n)shape(face,hair,0,.006,-.135,.154,.143,.143,orb)
 for(let d of [-1,1]){
 shape(face,skin,.1*d,-.009,0,.028,.056,.024,orb)
 if(!n)shape(face,gold,.103*d,-.04,.014,.019,.034,.019,orb)}
 tailor(human,uniform,[[.86,.169],[1,.171],[1.12,.156],[1.25,.18],[1.36,.202],[1.431,.217],[1.463,.195],[1.497,.079],[1.512,.069],[1.512,.042]])
 for(let d of [-1,1])person(uniform,d*.053,1.466,.081,.078,.11,.035,soft,0,.56*d)
 person(gold,.116,1.382,.119,.07,.026,.012)
 if(n){
 tailor(human,0x24332c,[[.622,.221],[.78,.205],[.952,.19],[1.034,.18],[1.071,.173]])
 person(0x18241f,0,1.057,0,.371,.037,.251,cyl)
 for(let j=0;j<5;j++)person(0xb19f82,0,1.139+.067*j,.136,.013,.013,.013,ball)
 }else{
 person(uniform,0,1.226,.14,.225,.708,.043,soft,0,-.57)
 person(gold,-.074,1.28,.169,.019,.613,.012,soft,0,-.57)
 }
 const legs=[]
 for(let d of [-1,1]){
 const leg=group(human);leg.position.set(d*.094,.96,0);legs.push(leg)
 tailor(leg,0x212426,[[-.904,.069],[-.85,.075],[-.79,.064],[-.53,.073],[-.49,.081],[-.39,.079],[-.22,.085],[-.03,.098],[.042,.085]])
 shape(leg,0x251c18,0,-.91,.047,.149,.126,.274,orb)
 person(uniform,d*.223,1.291,.031,.132,.398,.144,orb,0,d*.19,-.14)
 person(uniform,d*.221,1.15,.158,.111,.107,.302,orb,d*-.32,0,-.22)
 person(uniform,d*.261,1.125,.086,.119,.109,.13,orb)
 person(skin,d*.159,1.193,.315,.084,.066,.152,orb,-d*.26)
 for(let j=0;j<4;j++)person(skin,d*(.118+j*.019),1.204,.39,.019,.034,.094,orb)
 }
 if(n){
 person(0x64472d,0,1.235,.354,.549,.023,.378,cyl)
 for(let d of [-1,1]){
 person(white,d*.118,1.26,.36,.194,.02,.194,cyl)
 person(white,d*.118,1.317,.36,.12,.105,.12,cyl)
 person(0x58361a,d*.118,1.37,.36,.108,.004,.108,cyl)
 person(white,d*.19,1.317,.36,.055,.052,.021,orb)}}
 shade(human,0,-.038,0,1.12,.7)
 human.traverse(obj=>obj.userData.moving=true)
 team.push({human,legs,face,n})
 }
 const roof=group();shape(roof,ebony,0,0,-1,29.1,.35,11.25)
 for(let s of [-1,1])shape(roof,wood,0,1.023,-1+s*2.82,29.45,.22,5.93,cube,0,0,s*.29,'tile')
 for(let j=0;j<89;j++)shape(roof,ebony,-14.41+j*.328,.0,-1,.102,.19,11.52)
  for(let {g,geo,mat,ms} of batches.values()){
 let mesh=new T.InstancedMesh(geo,mat,ms.length);ms.forEach((m,i)=>mesh.setMatrixAt(i,m))
 const floorIndex=Math.max(floors.indexOf(g),beds.indexOf(g))
 if(floorIndex>=0&&mat===mats[[0x435548,0x8e462d,0x607b72,0x947446,0x7a3d32,0x354454][floorIndex]+(geo===pillow?'linen':'')+'true']){
 accents.push([mat,floorIndex])
 }
 mesh.castShadow=!g.userData.moving&&mat!==ao&&geo!==leaf&&geo!==ball;mesh.receiveShadow=mat!==ao;g.add(mesh)}
 let lastMirror=null,last=-1,prevOpen=1,prevRoom=-1
 function frame(s,w,h,t){
 if(w!==canvas.width||h!==canvas.height)gl.setSize(w,h,false);gl.setViewport(0,0,w,h)
 time.value=t;night.value=s.night
 const inside=s.z<.32
 const area=s.wing||0
 installations.forEach((g,n)=>g.visible=Math.floor(n/6)===area)
 const plans=[[0,1,1,1],[1.57,.87,.92,.92],[.0,.89,.91,.79],[-.11,.89,.88,1.06],[0,1,1,1],[.13,.862,.87,.91],[1.57,.92,.94,.96],[.184,.845,.78,.94],[1.57,.86,.91,.79],[.22,.812,.832,.93],[0,.958,.93,1.03],[-.214,.824,.832,.87],[.13,.945,.85,1.03],[1.57,.81,.861,.83],[-.14,.852,.87,.84],[1.57,.956,.918,1.06],[0,.921,.942,1.03],[.0,1,.95,1.04]]
 beds.forEach((bed,i)=>{
 let [angle,w,d,h]=plans[area*6+i],side=angle>1
 bed.scale.set(w,h,d);bed.rotation.y=angle
 const pivot=new V(-2.15,0,-3.9).multiply(bed.scale).applyQuaternion(bed.quaternion)
 bed.position.set((side?-2.64:-2.15)-pivot.x,0,(side?-3.02:-3.685)-pivot.z)
 })
 
 const palettes=[null,[0x6a4534,0x624f32,0x35525a,0x506248,0x994a35,0x6e6743],[0x365275,0x2d6465,0x40586d,0x7d5c32,0x425163,0x847043]]
 decor.forEach(([rug,c],i)=>rug.material.color.setHex(area?palettes[area][i]:c))
 for(const [mat,i] of accents)mat.color.setHex(area?palettes[area][i]:decor[i][1])
 details.forEach(({hospitality,palm,court,plain},i)=>{
 palm.visible=area===1;court.visible=area===2
 hospitality.visible=s.served===area*6+i
 plain.visible=!hospitality.visible
 })
 team.forEach(({human,legs,face,n})=>{
 const f=Math.sin((t-36)*.54),g=Math.cos((t-36)*.54)
 pavilions[n].visible=!inside&&s.z>5
 human.position.set(n?.16*Math.sin(t*.63):-.24,.115+(n?.017*Math.cos(t*7):0),n?f*1.45:-1.967)
 human.rotation.y=n?1.57*(1-Math.tanh(4*g))+.06*Math.cos(t*.63):.08*Math.sin(t*.7)
 face.rotation.set(.055*Math.cos(2*t),.19*Math.sin(t*.8),.02)
 legs.forEach((leg,i)=>leg.rotation.x=n?(i?1:-1)*.275*Math.sin(3.5*t)*Math.abs(g):0)
 })
 for(let i=0;i<6;i++)floors[i].visible=!inside||s.room===i
 roof.visible=!inside
 grounds.visible=!inside||Math.cos(s.yaw)<.55||s.pitch<-.5
 
 scene.environmentIntensity=.46-.31*s.night;skyLight.intensity=1.54-1.05*s.night;sun.intensity=3.95-3.25*s.night;sun.color.setRGB(1,.88-.62*s.night,.68-.59*s.night)
 drapes.forEach(({drape,i})=>drape.scale.x=1-.84*(i===s.room?s.open:1))
 floors.forEach((f,i)=>f.position.y=(i%3)*(H+s.spread*3.6));roof.position.y=12.78+s.spread*40;roof.visible=!inside&&s.spread<.45
 if(last!==s.spread && (s.spread===0||s.spread===1||Math.abs(last-s.spread)>.18)){gl.shadowMap.needsUpdate=true;last=s.spread;prevRoom=s.room;prevOpen=s.open}
 camera.aspect=w/h;camera.position.set(s.x,s.y,s.z);camera.rotation.set(s.pitch,s.yaw,0,'YXZ')
 camera.fov=s.fov+(camera.aspect<1?s.wide:0);camera.updateProjectionMatrix()
 if(s.z>7 && Math.abs(s.x)<16 && (window.top!==window||lastMirror===null||Math.abs(lastMirror.z-s.z)>1.45||Math.abs(lastMirror.yaw-s.yaw)>.048||Math.abs(lastMirror.pitch-s.pitch)>.07||lastMirror.w!==w)){lastMirror={...s,w};
 mirror.copy(camera);mirror.position.y=-.09-camera.position.y;mirror.rotation.set(-s.pitch,s.yaw,0,'YXZ')
 mirror.updateMatrixWorld();reflection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
 grounds.visible=false;allWater.forEach(o=>o.visible=false)
 gl.setRenderTarget(reflectTarget);gl.render(scene,mirror);gl.setRenderTarget(null)
 grounds.visible=true;allWater.forEach(o=>o.visible=true)}
 gl.render(scene,camera)
 return floors.map((f,i)=>{let p=new V(bay(i),f.position.y+1.79,2.93).project(camera);return [(p.x+1)*w*.5,(1-p.y)*h*.5]})
 }
 frame.ready=ready;return frame
}




