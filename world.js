import {GLTFLoader} from './assets/actor-loader.js'
import {bay} from './scene.js'
import * as T from './assets/three.module.min.js'
import {RoundedBoxGeometry} from './assets/round.js'
export const H=4.3, V=T.Vector3
export function world(canvas){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.045,550)
 const gl=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true
 let seed=46
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const sun=new T.DirectionalLight(0xffebca,2.12),skyLight=new T.HemisphereLight(0xd1ebfa,0xedc6a1,1.8)
 sun.position.set(-25,14,19);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-53,right:53,top:31,bottom:-26,near:-15,far:123});sun.shadow.normalBias=.014;sun.shadow.bias=-.00018
 scene.add(sun,skyLight);scene.fog=new T.FogExp2(0xb1c7cd,.0035)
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
 const clouds=load('sky'),day=load('bay'),dusk=load('golden'),waves=load('waves')
 const env=load('env',true);env.mapping=T.EquirectangularReflectionMapping;scene.environment=env
 const reflectTarget=new T.WebGLRenderTarget(384,240,{depthBuffer:true}),mirror=new T.PerspectiveCamera(),reflection=new T.Matrix4()
 const time={value:0},night={value:0},allWater=[]
 function shader(body){return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time,night,clouds:{value:clouds},day:{value:day},dusk:{value:dusk},waves:{value:waves},reflected:{value:reflectTarget.texture},transform:{value:reflection}},vertexShader:`varying vec3 pos; void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,fragmentShader:`
 varying vec3 pos;uniform float night,time;uniform sampler2D clouds,day,dusk,waves,reflected;uniform mat4 transform;
 vec3 skyAt(vec3 d){
 vec2 uv=vec2(atan(d.x,d.z)*.159155+.544,asin(clamp(d.y,-1.,1.))*.31831+.501);
 float farShore=smoothstep(.05,.66,-d.z);
 vec3 openSky=pow(textureLod(clouds,vec2(uv.x+.1,uv.y+.052),0.).rgb,vec3(2.6));
 vec3 a=pow(textureLod(day,vec2(uv.x-.06,uv.y+.058*max(d.y,0.)+.011),0.).rgb,vec3(2.35));
 float cloudWeight=farShore*smoothstep(-.095,.007,d.y);
 a=mix(a,openSky,cloudWeight);
 a=mix(a,vec3(.68,.79,.91),farShore*.285*exp(-abs(d.y)*8.));
 vec3 b=pow(textureLod(dusk,uv+vec2(.084,0.),0.).rgb,vec3(1.86));
 float skyMask=max(cloudWeight,smoothstep(.34,.66,a.b-a.r*.42+.08));
 b=mix(a*vec3(.6,.4,.34),b,skyMask);
 float sun=length(d-normalize(vec3(-.125,.077,1.)));
 return mix(a*vec3(1.15,1.23,1.14)+vec3(.015,.025,.035),b*vec3(1.12,.82,.75)+vec3(.05,.0,.04),night)+vec3(1.,.68,.27)*(.32*exp(-sun*9.)+1.55*(1.-smoothstep(.022,.024,sun)))*night;}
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
 vec2 grid=fract(p*4.+ripple*.44);
 float grout=1.-smoothstep(.01,.045,min(grid.x,grid.y));
 float glint=pow(max(0.,1.-abs(ripple.x*ripple.y)*3.),6.);
 shallow*=.78+.25*glint+.07*grout;
 vec3 pool=mix(shallow*(1.-night*.62),mix(skyCol,pow(max(refl,vec3(.0)),vec3(.69)),smoothstep(7.,10.,cameraPosition.z)),.24+fres*.58);
 vec3 col=mix(pool,mix(deep*(1.-night*.57),skyCol,.16+fres*.78),sea);
 if(pos.y>.25)col=mix(shallow*(1.-night*.65),skyCol,.21+fres*.63);
 if(sea>.5){
 float shore=length((p-vec2(0.,-10.))/vec2(72.,41.7));
 float foam=1.-smoothstep(.0,.049,abs(shore-1.01+.012*sin(time*1.36+p.x*.56)+ripple.x*.047));
 col=mix(col,vec3(.96,.94,.89),foam*.78);
 col=mix(col,skyAt(d),smoothstep(80.,185.,length(p)));
 }
 float spec=max(dot(r,normalize(vec3(-.125,.077,1.))),0.);
 col+=vec3(1.,.82,.54)*(pow(spec,650.)*.67+pow(spec,75.)*.16);
 gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(1.68)),1.);`)
 function group(parent=scene){let g=new T.Group();parent.add(g);return g}
 function water(g,x,y,z,w,d){
 let o=new T.Mesh(new T.PlaneGeometry(w,d),waterMat);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);g.add(o);allWater.push(o)}
 const tileMap=load('tilediff',true,7,1),tileN=load('tilenor_gl',false,7,1)
 const maps={onyx:load('onyxdiff',true),split:load('splitdiff',true,1,1),coast:load('coastdiff',true,29,19),deck:load('deckdiff',true,7,5),linen:load('cottondiff',true,1.3),foliage:load('foliagediff',true),pillow:load('pillowdiff',true),cotton:load('cottondiff',true),wood:load('graindiff',true),teak:load('teakdiff',true,3,3),rug:load('rugdiff',true,2),stone:load('stuccodiff',true,2),tile:tileMap}
 const normals={onyx:load('onyxnor_gl'),split:load('splitnor_gl'),coast:load('coastnor_gl',false,29,19),deck:load('decknor_gl',false,7,5),pillow:load('pillownor_gl'),foliage:load('foliagenor_gl'),wood:load('grainnor_gl'),teak:load('teaknor_gl',false,3,3),rug:load('rugnor_gl',false,2),linen:load('cottonnor_gl',false,2),stone:load('stucconor_gl',false,2),tile:tileN}
 
 function indirect(mat){
 mat.onBeforeCompile=code=>{
 Object.assign(code.uniforms,{baked:{value:volume},duskLevel:night})
 code.vertexShader='varying vec3 roomP; varying vec3 roomN; \n'+code.vertexShader.replace('#include <project_vertex>',`
 #include <project_vertex>
 vec3 wp=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);
 roomP=wp-vec3(round(wp.x/31.)*31.+sign(wp.x-round(wp.x/31.)*31.)*5.58,modelMatrix[3].y,0.);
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
 if(color===gold)return new T.MeshStandardMaterial({color:0xe1b977,metalness:.74,roughness:.27,envMapIntensity:1.36})
 if(kind==='lit')return new T.MeshBasicMaterial({color,toneMapped:false})
 let c=new T.Color(color),metal=color===gold
 if(kind==='deck')c.setRGB(1.04,.966,.84)
 if(kind==='coast')c.setRGB(1.15,.96,.68)
 if(kind==='onyx')return new T.MeshStandardMaterial({color,map:maps.onyx,normalMap:normals.onyx,normalScale:new T.Vector2(.52,.52),roughness:.28,metalness:.06,envMapIntensity:.51})
 if(kind==='linen')c.multiply(new T.Color().setRGB(3.18,2.24,1.47))
 if(kind==='wood')c.setScalar(color===wood?2.15:color===oak?3.25:1.03)
 if(kind==='teak')c.setScalar(1.05)
 if(kind==='stone')c.setRGB(2.6,2.53,2.43)
 if(kind==='tile')c.setScalar(.81)
 const mat=new T.MeshPhongMaterial({color:c,map:maps[kind]||null,normalMap:normals[kind]||null,shininess:metal?80:kind==='teak'?32:14,specular:metal?0xc4a475:kind==='teak'?0x454136:0x111111,side:['leaf','foliage'].includes(kind)?T.DoubleSide:T.FrontSide})
 if(kind==='pillow')mat.color.setScalar(1.18)
 if(kind==='foliage')mat.color.setScalar(1.36)
 if(kind==='linen')mat.normalScale.setScalar(.48)
 if(kind==='rug')mat.normalScale.setScalar(.5)
 return mat
 }

 function texture(kind){
 let el=document.createElement('canvas');el.width=el.height=512
 let c=el.getContext('2d');c.fillStyle='white';c.fillRect(0,0,512,512)
 if(kind==='shadow'){let grad=c.createRadialGradient(256,256,10,256,256,256);grad.addColorStop(0,'#130700ad');grad.addColorStop(.67,'#1f100854');grad.addColorStop(1,'#23150300');c.clearRect(0,0,512,512);c.fillStyle=grad;c.fillRect(0,0,512,512)}
 else if(kind==='linen')c.multiply(new T.Color().setRGB(3.18,2.24,1.47))
 if(kind==='wood')for(let j=0;j<2200;j++){let x=rnd()*512,y=rnd()*512;c.fillStyle='rgba(42,13,4,'+rnd()*.17+')';c.fillRect(x,y,10+rnd()*265,.4+rnd()*2)}
 else for(let j=0;j<50000;j++){c.fillStyle='rgba(65,44,25,'+rnd()*.17+')';c.fillRect(rnd()*512,rnd()*512,2,2)}
 let tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;return tex}
 const ao=new T.MeshBasicMaterial({transparent:true,map:texture('shadow'),depthWrite:false})
 const cube=new T.BoxGeometry(),soft=new RoundedBoxGeometry(1,1,1,1,.14),cyl=new T.CylinderGeometry(.5,.5,1,32),ball=new T.SphereGeometry(.5,16,10),plane=new T.PlaneGeometry(),tmp=new T.Object3D(),batches=new Map(),mats={}
 const wood=0x915436,oak=0xd5a16f,ebony=0x49281c,white=0xfff5dc,gold=0xc8904d
 function shape(g,color,x,y,z,w,h,d,geo=cube,ry=0,rz=0,rx=0,kind=''){
 if(!kind)kind=[wood,oak,ebony].includes(color)?'wood':color===white?'linen':''
 if(kind===''&&color!==ao&&color!==gold&&x<0&&geo===soft)kind='linen'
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
 const material=indirect(new T.MeshPhongMaterial({side:T.DoubleSide,color:throwOnly?0x546554:0xfff8ea,normalMap:normals.linen,map:maps.linen,normalScale:new T.Vector2(.76,.76)}))
 material.color.multiply(new T.Color().setRGB(3.8,2.6,1.65));let obj=new T.Mesh(mesh,material);obj.castShadow=true;obj.receiveShadow=true;return obj}
  const cushion=new T.SphereGeometry(.5,16,12)
 const cp=cushion.attributes.position
 for(let j=0;j<cp.count;j++){const x=cp.getX(j),y=cp.getY(j),z=cp.getZ(j),f=n=>Math.sign(n)*.5*Math.pow(Math.abs(n*2),.61)
 cp.setXYZ(j,f(x),f(y),f(z)*(1+.08*Math.sin(x*25)*Math.pow(y*2,4)))}
 cushion.computeVertexNormals()
 const grounds=group()
 water(grounds,0,-.78,0,450,450)
 shape(grounds,0xcbb997,0,-.87,-6,93,.45,75,cyl,0,0,0,'linen')
 shape(grounds,white,0,-.48,4,45,.55,35,cube,0,0,0,'deck')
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
 for(let j=0;j<14;j++){let r=(.23+rnd()*.14)*h;shape(grounds,[0x233d21,0x4b672f,0x596d29][j%3],x+lean*h*.27,h*.97,z,r,r,r,leaf,j*2.4+x,0,.56-j*.088,'leaf')}
 shade(grounds,x,-.2,z,4,3)}
 // The tree line wraps the villas and continues around the headlands.
 shape(grounds,0xb69760,0,-1.6,-10,145,2.4,83,cyl,0,0,0,'coast')
 for(let s of [-1,1]){
 const x=31*s
 shape(grounds,white,x,-.4,2,31,.53,25,cube,0,0,0,'deck')
 water(grounds,x,-.06,15,19,9)
 for(let d of [-1,1]){
 shape(grounds,white,x+d*9.6,-.108,15,.34,.18,9.32)
 shape(grounds,white,x,-.108,15+d*4.51,19.5,.18,.34)
 shape(grounds,wood,x+d*10.98,-.158,14.8,2.36,.16,10.4,cube,0,0,0,'teak')
 }
 for(let j=0;j<8;j++)chair(grounds,x-7+2*j,-.127,8)
 for(let j=0;j<22;j++)palm(s*(46+rnd()*14),-11+rnd()*30,6+10*rnd())
 for(let j=0;j<6;j++)palm(s*(22+j*4),21+Math.sin(j),4+6*rnd())
 for(let j=0;j<44;j++)palm(s*(rnd()*62),-11-rnd()*18,9+9*rnd())
 for(let j=0;j<22;j++){
 let x=(18+rnd()*38)*s,z=22+rnd()*2
 shape(grounds,0x5b512f,x,-.34,z,2.5,.5,1.68,ball)
 for(let v=0;v<9;v++)shape(grounds,[0x53732b,0x26412b,0x648741][v%3],x,.09,z,1.4,2.5,1.8,leaf,v*2.4,0,-.12-rnd()*1.17,'leaf')
 }
 for(let j=0;j<8;j++){
 const x=s*(5.3+j*2.45)
 palm(x,23.5+rnd(),4.1+rnd()*3.6)
 shape(grounds,0x453628,x,-.12,23.5,2.48,.81,1.78,cube,0,0,0,'wood')
 for(let v=0;v<19;v++)shape(grounds,[0x53732b,0x323f21,0x546932][v%3],x+Math.cos(v)*.75,.22,23.5+Math.sin(v)*.49,1.08,1.5,1.28,leaf,v*2.4,0,-.14-rnd()*1.08,'leaf')
 }
 }
 // The horizon is a photographic environment. Nearby rocks and water retain parallax.
 for(let side of [-1,1])for(let j=0;j<31;j++){
 let r=.8+2.5*rnd()
 shape(grounds,0x564334,side*(41+13*rnd()),-.78,20+rnd()*8,r*2.4,r,r*1.84,ball,rnd(),rnd()*.45,0,'stone')
 }
 for(let j=0;j<4;j++){
 const x=j*17-24,z=58+j*9
 shape(grounds,0x50362a,x,-.71,z,4.6,.66,1.5,ball)
 shape(grounds,white,x,.76,z,.052,3.06,.052,cyl)
 const sail=new T.BufferGeometry()
 sail.setAttribute('position',new T.Float32BufferAttribute([x,.05,z,x,2.42,z,x+1.75,.05,z],3))
 const boat=new T.Mesh(sail,new T.MeshBasicMaterial({color:0xffedcc,side:T.DoubleSide}));grounds.add(boat)
 }

 const balustrade=new T.MeshStandardMaterial({color:0x588e89,envMapIntensity:1.9,roughness:.07,metalness:.72,transparent:true,opacity:.33,depthWrite:false,side:T.DoubleSide})
 const glazing=new T.MeshStandardMaterial({color:0x395452,roughness:.068,metalness:.82,transparent:true,opacity:.56,envMapIntensity:2.65,depthWrite:false,side:T.DoubleSide})
 const glassDoors=[]
 const floors=[],drapes=[],lights=[],decor=[],details=[],accents=[],beds=[],installations=[]
 const centers=[0,-31,31]
 for(let idx=0;idx<18;idx++){
 const i=idx%6,house=Math.floor(idx/6)
 const floor=group();floor.userData.suite=true;floors.push(floor);floor.position.x=bay(i)+centers[house]
 const b=(...args)=>shape(floor,...args),accent=[0x435548,0x8e462d,0x607b72,0x947446,0x7a3d32,0x354454,0x6a4534,0x624f32,0x35525a,0x506248,0x994a35,0x6e6743,0x365275,0x2d6465,0x40586d,0x7d5c32,0x425163,0x847043][idx]
 b(white,0,-.23,-1,11.16,.43,10.6,cube,0,0,0,'stone');b(ebony,0,-.36,4.32,11.16,.13,.1)
 b(0xffd899,0,-.28,4.34,11.16,.022,.026,cube,0,0,0,'lit')
 b(oak,0,0,-1,11.12,.04,10.55,cube,0,0,0,'teak')
 b(white,0,1.98,-6.05,11.16,4,.2)
 b(wood,0,3.914,-2.98,11.12,.09,6.19)
 b(wood,0,3.945,2.15,11.17,.09,4.42)
 // Recessed glazing, bronze rails, rain screens and planted balcony edges.
 for(let sign of [-1,1]){
 const sliding=group(floor)
 const pane=new T.Mesh(new T.PlaneGeometry(5.21,3.59),glazing)
 sliding.add(pane);pane.position.set(sign*2.605,1.88,.28)
 glassDoors.push({sliding,sign,idx})
 for(let k=0;k<3;k++)shape(sliding,ebony,sign*(.026+1.73*k),1.88,.285,.048,3.66,.068)
 b(0xe4c28a,sign*4.78,1.19,4.34,.6,.055,.65,cube,0,0,0,'onyx')
 b(0x563f30,sign*4.78,.64,4.34,.55,1.05,.58,cube,0,0,0,'split')
 for(let k=0;k<10;k++)b(k%2?0x354934:0x627342,sign*4.78,1.25,4.34,.71,1.16,.92,leaf,k*2.4,0,-.88+.047*k,'leaf')
 }
 if(i%3>0){
 for(let sign of [-1,1]){
 b(ebony,sign*3.99,-.17,4.5,2.94,.37,.64)
 for(let k=0;k<18;k++){
 let x=sign*(2.68+k*.155)
 b(k%2?0x2e4a35:0x526028,x,.026,4.6,.43,.83,.68,leaf,k*2.4,0,k%3?-.57:.57,'leaf')
 }
 }}
 b(ebony,0,3.72,4.43,10.97,.25,.38)
 b(0xffc478,0,3.59,4.44,10.35,.03,.065,cube,0,0,0,'lit')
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
 // One framed woven panel with inlaid brass instead of repeated prints.
 b(ebony,-5.19,2,-2.92,.1,1.94,3.78)
 b(gold,-5.128,2,-2.92,.036,1.88,3.712)
 b(0xf5dfbd,-5.104,2,-2.92,.026,1.853,3.677,cube,0,0,0,'split')
 for(let k=0;k<36;k++){
 const a=k*.1745329
 b(accent,-5.078,2+.48*Math.cos(a),-2.92+.48*Math.sin(a),.042,.68,.081,ball,0,0,a+.29,'linen')
 }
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
 b(0x856447,-2.18,1,-5.64,5.95,2,.17,cube,0,0,0,'split')
 for(let k=0;k<19;k++)b(0x8a5f42,-4.973+k*.31,1.044,-5.492,.304,1.88,.128,soft,0,0,0,'linen')
 b(0xffda89,-2.18,2,-5.53,5.95,.045,.05,cube,0,0,0,'lit')
 b(0xead2ad,-2.16,.04,-3.57,5.45,.032,4.77,cube,0,0,0,'rug')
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
 fixed(wood,x,.49,-5,.95,.79,.84,soft);fixed(white,x,.895,-5,.97,.048,.87,cube,0,0,0,'onyx');fixed(gold,x,.61,-4.56,.25,.04,.05)
 fixed(ebony,x,3.11,-4.98,.024,1.55,.024,cyl)
 fixed(0xffdeab,x,2.24,-4.98,.44,.46,.44,ball,0,0,0,'lit')
 for(let j=0;j<28;j++)fixed(wood,x+Math.cos(j*.2244)*.35,2.26,-4.98+Math.sin(j*.2244)*.35,.015,.64,.015)
 for(let j=0;j<8;j++)fixed(wood,x,1.955+.087*j,-4.98,.726,.014,.726,cyl)
 for(let h of [1.92,2.6])fixed(gold,x,h,-4.98,.73,.044,.73,cyl)
 fixed(0x827969,x,1.119,-5,.357,.421,.357,ball);fixed(0x827969,x,1.335,-5,.157,.158,.157,cyl)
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
 for(let j=0;j<3;j++)fixed(j===1?accent:white,-2.15+side*2.37,.94+j*.045,-4.82,.45,.036,.29,cube,j*.11)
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
 {const k=house
 const n=i+6*k, feature=group(floor);feature.userData.suite=true;installations[n]=feature
 const put=(...a)=>shape(feature,...a)
 const palette=[0x4d6950,0x977852,0xedd9b3,0x384a32,0x552c2b,0xdba275,0x395344,0xc08e76,0x303738,0x265978,0x7a4233,0x845538,0xc28a69,0x293935,0x264d81,0x694637,0x203557,0x176562]
 const color=palette[n]
 const screen=(x,y,z,w,h,tone)=>put(tone,x,y,z,w,h,.074,soft,0,0,0,w>3?'onyx':'')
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
 b(white,3.24,.96,-5.29,3.75,.17,.96,cube,0,0,0,'onyx');b(white,3.24,1.11,-5.26,1.08,.23,.77,cyl);b(gold,3.84,1.28,-5.41,.062,.51,.062,cyl)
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
 const actors=new GLTFLoader(manager)
 const light=new T.PointLight(0xffdfbd,0,8,2)
 scene.add(light)
 for(let n=0;n<2;n++){
 const lobby=group();pavilions.push(lobby);lobby.position.set(n?19:-19,-.18,14)
 const add=(...a)=>shape(lobby,...a)
 add(wood,0,0,0,7.55,.18,9,cube,0,0,0,'teak')
 add(wood,0,3.85,0,8.1,.27,9.25)
 add(n?0x34534a:0x47463e,0,1.97,-4.26,7.5,3.93,.22,cube,0,0,0,'onyx')
 for(let sign of [-1,1]){
 add(0xffc882,sign*1.12,1.97,-4.12,.039,3.65,.031,cube,0,0,0,'lit')
 add(gold,sign*1.077,1.97,-4.12,.022,3.65,.031)
 add(white,sign*2.46,2.1,-4.137,2.54,3.82,.032,cube,0,0,0,'split')
 }
 for(let d of [-1,1])add(wood,0,4.284,d*2.36,8.45,.19,4.97,cube,0,0,d*.158,'tile')
 for(let s of [-1,1]){
 for(let z of [-3.8,.3,4.12]){add(ebony,3.46*s,1.88,z,.25,3.85,.25);add(gold,3.46*s,.47,z,.28,.06,.28)}
 plant(lobby,s*2.76,.11,-2.93,1.06)
 for(let j=0;j<17;j++)add(wood,s*(1.15+j*.12),1.93,-4.1,.066,3.74,.14)
 for(let z of [-2.23,1.7]){add(ebony,1.83*s,3.37,z,.027,.97,.027,cyl);add(0xffd194,1.83*s,2.88,z,.57,.42,.57,ball,0,0,0,'lit')
 for(let j=0;j<20;j++)add(wood,1.83*s+.34*Math.cos(j*.314),2.88,z+.34*Math.sin(j*.314),.024,.51,.024,cyl)}
 }
 for(let j=0;j<24;j++)add(wood,-3.5+j*.3,3.67,0,.08,.14,8.9)
 for(let k=0;k<23;k++){
 let a=k/22*Math.PI
 add(gold,.61*Math.cos(a),2.24+.61*Math.sin(a),-4.036,.043,.441,.072,cube,0,a-1.57)
 }
 for(let k=0;k<4;k++)add(gold,0,2.16-.069*k,-4.036,1.23-.13*k,.021,.062)
 if(!n){
 add(wood,0,.63,-1.25,4.44,1.13,.89)
 for(let j=0;j<72;j++)add(ebony,-2.16+j*.061,.59,-.794,.033,.97,.055)
 add(white,0,1.22,-1.25,4.64,.12,1.04,cube,0,0,0,'onyx')
 add(gold,0,1.115,-.758,4.46,.04,.055)
 add(0x1c2625,.84,1.432,-1.22,.49,.31,.042,cube,0,0,-.12)
 add(0x1c2625,.84,1.29,-1,.49,.03,.34)
 add(ebony,-.87,1.301,-.98,.25,.036,.25,cyl);add(gold,-.87,1.329,-.98,.21,.032,.21,cyl);add(gold,-.87,1.35,-.98,.18,.122,.18,ball)
 add(ebony,-.87,1.412,-.98,.016,.038,.016,cyl);add(gold,-.87,1.44,-.98,.049,.015,.049,cyl)
 add(ebony,.34,1.31,-1.04,.011,.197,.011,cyl,0,0,1.57);plant(lobby,1.86,1.29,-1.25,.42)
 add(white,0,1.29,-1.04,.46,.024,.29,cube,.14)
 }else{
 for(let s of [-1,1])for(let z of [-1.99,.76,3.19]){
 let x=s*2
 add(ebony,x,.54,z,.21,.91,.21,cyl);add(0xf8e3c0,x,1,z,1.52,.085,1.52,cyl,0,0,0,'onyx');add(gold,x,.953,z,1.53,.019,1.53,cyl)
 for(let d of [-1,1]){
 for(let sx of [-1,1])for(let sz of [-1,1])add(ebony,x+sx*.222,.35,z+d*.95+sz*.208,.045,.51,.044,cyl,0,-.061*sx)
 add(0x245248,x,.635,z+d*.95,.635,.17,.58,soft,0,0,0,'linen')
 add(0x24453c,x,.954,z+d*1.195,.653,.74,.104,soft,0,0,0,'linen')
 for(let k=0;k<8;k++)add(0x356255,x-.28+k*.08,.98,z+d*1.136,.078,.61,.089,soft,0,0,0,'linen')
 add(white,x,1.06,z+d*.48,.39,.044,.39,cyl);add(gold,x+.26,1.064,z+d*.45,.02,.02,.26)
 add(0xcc9956,x,1.097,z+d*.48,.22,.07,.22,ball)}
 add(0x284530,x,1.19,z,.14,.33,.14,cyl);add(0xffbc84,x,1.4,z,.18,.16,.18,ball)}
 }
 // Rigged, textured staff in the same coordinate system as the furniture.
 const human=group(lobby)
 human.position.set(n?.17:-.26,n?.113:.235,n?.4:-1.97)
 shade(human,0,-.041,0,1.34,.82)
 actors.load('assets/'+(n?'server':'host')+'.glb',asset=>{
 const model=asset.scene
 human.add(model)
 const mixer=new T.AnimationMixer(model)
 const action=name=>mixer.clipAction(asset.animations.find(a=>a.name===name)).play()
 const idle=action('Idle'),gesture=action(n?'Talk':'Wave')
 gesture.weight=0
 mixer.update(0)
 model.updateMatrixWorld(true)
 const box=new T.Box3().setFromObject(model,true),h=box.max.y-box.min.y
 const scale=(n?1.82:1.74)/h
 model.scale.multiplyScalar(scale)
 model.position.y+=scale*(human.getWorldPosition(new V()).y-box.min.y)
 model.traverse(o=>{if(o.isMesh){
 o.frustumCulled=false;o.castShadow=false;o.receiveShadow=true
 const m=o.material
 if(m.name==='Trousers')m.color.set(0x272825)
 if(m.name==='Top_shirt'){
 m.color.set(0xe4ded3);m.normalMap=normals.linen;m.normalScale.setScalar(.22);m.roughness=.7
 }
 if(m.name.endsWith('_head')||m.name==='Skin_shirt'){
 m.roughness=.59;m.color.setRGB(.91,.84,.8);m.metalness=0
 }
 if(m.name==='f014_body'){m.roughness=.71;m.color.setRGB(1.12,1.19,1.14)}
 m.envMapIntensity=.74
 }})
 let carry=()=>{}
 if(n){
 const tray=group(human)
 const dish=(r,y,h,color,x=0,z=0)=>{
 const m=new T.Mesh(new T.CylinderGeometry(r,r*.94,h,36),new T.MeshStandardMaterial({color,metalness:color===gold?.72:.11,roughness:.26}))
 m.position.set(x,y,z);tray.add(m)}
 dish(.305,0,.022,gold);dish(.297,.015,.01,0x392116)
 for(let side of [-1,1]){
 const x=side*.113
 dish(.093,.029,.016,0xede6d4,x);dish(.054,.081,.09,0xfcf7ee,x)
 dish(.055,.126,.005,gold,x);dish(.049,.129,.003,0x432816,x)
 const handle=new T.Mesh(new T.TorusGeometry(.026,.006,8,18),new T.MeshStandardMaterial({color:0xfff9e2}))
 handle.position.set(x+side*.06,.083,0);tray.add(handle)
 }
 const pos=o=>o.getWorldPosition(new V())
 const aim=(bone,end,target)=>{
 const b=pos(bone),q=bone.parent.getWorldQuaternion(new T.Quaternion())
 const rot=new T.Quaternion().setFromUnitVectors(pos(end).sub(b).normalize(),target.clone().sub(b).normalize())
 bone.quaternion.premultiply(q.clone().invert().multiply(rot).multiply(q))
 }
 const arms=['Left','Right'].map(side=>['Arm','ForeArm','Hand','HandMiddle1'].map(key=>model.getObjectByName('mixamorig'+side+key)))
 carry=t=>{
 tray.position.set(0,1.105+.009*Math.sin(2*t),.387+.014*Math.sin(t))
 for(const [a,b,c,d] of arms){
 if(!a||!b||!c||!d)continue
 const p=pos(a),s=Math.sign(human.worldToLocal(p.clone()).x)
 const w=tray.localToWorld(new V(s*.209,-.03,-.084))
 const axis=w.clone().sub(p),l=axis.length(),upper=p.distanceTo(pos(b)),lower=pos(b).distanceTo(pos(c))
 axis.normalize()
 const bend=new V(.55*s,-1,-.32).transformDirection(human.matrixWorld)
 bend.addScaledVector(axis,-axis.dot(bend)).normalize()
 const h=(l*l+upper*upper-lower*lower)/(2*l)
 aim(a,b,p.addScaledVector(axis,h).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-h*h))))
 aim(b,c,w)
 aim(c,d,tray.localToWorld(new V(s*.147,-.04,.074)))
 }
 }
 }
 team.push({human,mixer,idle,gesture,n,carry})

 })
 // Set plates, drinking glasses, linens and pendant shadows.
 if(n){
 for(let side of [-1,1])for(let z of [-1.99,.76,3.19]){
 shade(lobby,2*side,.099,z,2.55,2.44)
 for(let d of [-1,1]){
 const x=side*2
 add(0xeee4cc,x,1.048,z+d*.48,.655,.012,.463,soft)
 add(0xebd3a6,x-.267,1.069,z+d*.48,.083,.036,.226,soft)
 add(0xd6d6cd,x-.395,1.164,z+d*.281,.018,.176,.018,cyl)
 add(0x758485,x-.395,1.274,z+d*.281,.103,.127,.103,ball)
 add(gold,x-.395,1.076,z+d*.281,.118,.018,.118,cyl)
 }}
 }else{
 shade(lobby,0,.099,-1.25,6.1,3.5)
 for(let d of [-1,1]){
 add(wood,d*2.82,.521,-1.72,.729,.914,.73,cyl)
 plant(lobby,d*2.82,.974,-1.72,.98)
 }
 }
 }
 // World-space sample radius from the camera depth buffer, followed by filmic output.
 const target=new T.WebGLRenderTarget(1,1,{type:gl.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)})
 const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const finish=new T.ShaderMaterial({uniforms:{source:{value:target.texture},depth:{value:target.depthTexture},invProj:{value:new T.Matrix4()},px:{value:new T.Vector2()}},
 vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 v;
 uniform sampler2D source,depth;
 uniform mat4 invProj;
 uniform vec2 px;
 vec3 pointAt(vec2 uv){
 vec4 p=invProj*vec4(uv*2.-1.,texture2D(depth,uv).x*2.-1.,1.);
 return p.xyz/p.w;
 }
 void main(){
 vec3 p=pointAt(v),n=normalize(cross(dFdx(p),dFdy(p)));
 float radius=clamp(.28/max(.1,-p.z),.006,.105);
 float occ=0.;
 vec2 dir=vec2(.86,.51);
 for(int i=0;i<12;i++){
 dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
 float f=(float(i)+.7)/12.;
 vec3 delta=pointAt(v+dir*vec2(px.x/px.y,1.)*radius*f*f)-p;
 float r=length(delta);
 occ+=max(0.,dot(n,delta)/max(.0001,r)-.065)*(1.-smoothstep(.015,.5,r));
 }
 vec3 col=texture2D(source,v).rgb;
 vec3 nx=texture2D(source,v+vec2(px.x*.7,0.)).rgb;
 vec3 mx=texture2D(source,v-vec2(px.x*.7,0.)).rgb;
 vec3 ny=texture2D(source,v+vec2(0.,px.y*.7)).rgb;
 vec3 my=texture2D(source,v-vec2(0.,px.y*.7)).rgb;
 float edge=length(abs(nx-mx)+abs(ny-my));
 col=mix(col,(nx+mx+ny+my)*.25,.39*smoothstep(.035,.4,edge));
 float mask=1.-smoothstep(18.,42.,-p.z);
 col*=mix(1.,exp(-occ*.33),mask);
 // Highlight roll-off and a small, depth-aware lens halo.
 vec3 halo=vec3(0.);
 for(int j=0;j<6;j++){
 vec2 o=vec2(cos(float(j)*1.047),sin(float(j)*1.047))*px;
 vec3 l=texture2D(source,v+o*4.).rgb;
 halo+=max(l-vec3(.87),vec3(0.));
 }
 col+=min(halo*.022,vec3(.145));
 col=pow(max(col,vec3(0.)),vec3(1.065))*vec3(1.03,1.,.994);
 col+=vec3(.006,.013,.017)*exp(-3.*col.g);

 vec2 q=v-.5;
 col*=1.04-.38*dot(q,q);
 col=mix(vec3(dot(col,vec3(.21,.72,.07))),col,.909);
 gl_FragColor=vec4(max(col,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
 post.add(new T.Mesh(new T.PlaneGeometry(2,2),finish))

 const roof=group();shape(roof,ebony,0,0,-1,29.1,.35,11.25)
 for(let s of [-1,1])shape(roof,wood,0,1.023,-1+s*2.82,29.45,.22,5.93,cube,0,0,s*.29,'tile')
 for(let j=0;j<89;j++)shape(roof,ebony,-14.41+j*.328,.0,-1,.102,.19,11.52)
  for(let {g,geo,mat,ms} of batches.values()){
 let mesh=new T.InstancedMesh(geo,mat,ms.length);ms.forEach((m,i)=>mesh.setMatrixAt(i,m))
 const floorIndex=Math.max(floors.indexOf(g),beds.indexOf(g))
 if(floorIndex>=0&&floorIndex<6&&mat===mats[[0x435548,0x8e462d,0x607b72,0x947446,0x7a3d32,0x354454][floorIndex]+(geo===pillow?'linen':'')+'true']){
 accents.push([mat,floorIndex])
 }
 mesh.castShadow=!g.userData.moving&&mat!==ao&&geo!==leaf&&geo!==ball;mesh.receiveShadow=mat!==ao;g.add(mesh)}
 // Keep all 18 independent rooms, trim small objects outside a close view.
 const fine=floors.map(f=>{
 const list=[]
 f.traverse(m=>{if(m.isMesh&&(m.geometry===pillow||m.geometry===foliage||m.geometry===ball||m.geometry===cyl||m.material===ao||m.geometry.attributes.position.count>4000))list.push(m)})
 return list
 })
 const roofs=centers.map((x,i)=>{let r=i?roof.clone():roof;r.position.x=x;scene.add(r);return r})
 const plans=[[0,1,1,1],[1.57,.87,.92,.92],[.0,.89,.91,.79],[-.11,.89,.88,1.06],[0,1,1,1],[.13,.862,.87,.91],[1.57,.92,.94,.96],[.184,.845,.78,.94],[1.57,.86,.91,.79],[.22,.812,.832,.93],[0,.958,.93,1.03],[-.214,.824,.832,.87],[.13,.945,.85,1.03],[1.57,.81,.861,.83],[-.14,.852,.87,.84],[1.57,.956,.918,1.06],[0,.921,.942,1.03],[.0,1,.95,1.04]]
 beds.forEach((bed,i)=>{
 let [angle,w,d,h]=plans[i],side=angle>1
 bed.scale.set(w,h,d);bed.rotation.y=angle
 const pivot=new V(-2.15,0,-3.9).multiply(bed.scale).applyQuaternion(bed.quaternion)
 bed.position.set((side?-2.64:-2.15)-pivot.x,0,(side?-3.02:-3.685)-pivot.z)
 })
 
 const palettes=[null,[0x6a4534,0x624f32,0x35525a,0x506248,0x994a35,0x6e6743],[0x365275,0x2d6465,0x40586d,0x7d5c32,0x425163,0x847043]]
 decor.forEach(([rug,c],i)=>rug.material.color.setHex(i>5?palettes[Math.floor(i/6)][i%6]:c).multiply(new T.Color().setRGB(3.1,2.14,1.4)))
 for(const [mat,i] of accents)mat.color.setHex(decor[i][1]).multiplyScalar(mat.map?2:1)
 let lastArea=-1,lastMirror=null,last=-1,prevOpen=1,prevRoom=-1,prevInside=false
 function easeDistance(z,a,b){const u=T.MathUtils.clamp((z-a)/(b-a),0,1);return u*u*(3-2*u)}
 function frame(s,w,h,t){
 if(w!==canvas.width||h!==canvas.height)gl.setSize(w,h,false);gl.setViewport(0,0,w,h)
 time.value=t;night.value=s.night
 const inside=s.z<.32
 const area=s.wing||0
 const offset=s.offset??centers[area],cx=s.x+offset
 fine.forEach((set,i)=>{
 const full=Math.abs(floors[i].position.x-cx)<15&&s.z<29&&!inside||inside&&i===s.room+6*area
 for(let m of set)m.visible=full
 })
 details.forEach(({hospitality,palm,court,plain},i)=>{
 palm.visible=i>=6&&i<12;court.visible=i>=12
 hospitality.visible=s.served===i
 plain.visible=!hospitality.visible
 })
 const venueCam=Math.abs(cx)>14&&Math.abs(cx)<23&&s.z>7&&s.z<23
 const roomCam=s.z<2.4
 pavilions.forEach((g,i)=>{g.visible=!inside&&s.z>5})
 team.forEach(({human,mixer,idle,gesture,n,carry})=>{
 human.visible=s.z>5&&s.z<32&&Math.abs(cx-(n?19:-19))<14
 if(!human.visible)return
 const k=n?.42+.25*Math.sin(.8*t):.46*Math.pow(Math.max(0,Math.sin(t*1.18)),3)
 idle.weight=1-k;gesture.weight=k;mixer.setTime(t*.88)
 human.rotation.y=.095*Math.sin(t*.78)+(n?-.1:.08);carry(t)
 })
 light.position.set(venueCam?(cx>0?18.53:-20.08):bay(s.room)+centers[area]-1.5,venueCam?2.53:s.room%3*H+2.81,venueCam?(cx>0?15.87:13.64):-2.47)
 light.intensity=venueCam?4.32:roomCam?6.65+3.4*s.night:0
 floors.forEach((f,i)=>f.visible=inside?s.room+area*6===i:(s.z>4.8||Math.floor(i/6)===area))
 roof.visible=!inside
 grounds.visible=!inside||Math.cos(s.yaw)<.55||s.pitch<-.5
 
 scene.environmentIntensity=.68-.46*s.night;skyLight.intensity=1.19-.9*s.night;sun.intensity=4.24-3.7*s.night;sun.color.setRGB(1,.784-.56*s.night,.538-.46*s.night)
 glassDoors.forEach(({sliding,sign,idx})=>{
 const f=s.room+area*6===idx?1-easeDistance(s.z,4.65,12.5):0
 sliding.scale.x=1-.805*f
 sliding.position.x=sign*5.21*(1-sliding.scale.x)
 })
 drapes.forEach(({drape,i})=>drape.scale.x=1-.84*(i===s.room?s.open:1))
 floors.forEach((f,i)=>f.position.y=(i%3)*(H+(Math.floor(i/6)===area?s.spread*3.6:0)))
 roofs.forEach((o,i)=>{o.position.y=12.78+(i===area?s.spread*40:0);o.visible=!inside&&(i!==area||s.spread<.45)})
 if(lastArea!==area){sun.target.position.x=centers[area];sun.target.updateMatrixWorld();sun.position.x=centers[area]-25}
 if(lastArea!==area||inside!==prevInside||prevRoom!==s.room||Math.abs(s.open-prevOpen)>.21||last!==s.spread && (s.spread===0||s.spread===1||Math.abs(last-s.spread)>.18)){gl.shadowMap.needsUpdate=true;last=s.spread;lastArea=area;prevRoom=s.room;prevOpen=s.open;prevInside=inside}
 camera.aspect=w/h;camera.position.set(cx,s.y,s.z);camera.rotation.set(s.pitch,s.yaw,0,'YXZ')
 camera.fov=s.fov+(camera.aspect<1?s.wide:0);camera.updateProjectionMatrix()
 if(s.z>7 && Math.abs(s.x)<16 && (window.top!==window||lastMirror===null||Math.abs(lastMirror.z-s.z)>1.45||Math.abs(lastMirror.yaw-s.yaw)>.048||Math.abs(lastMirror.pitch-s.pitch)>.07||lastMirror.w!==w)){lastMirror={...s,w};
 mirror.copy(camera);mirror.position.y=-.09-camera.position.y;mirror.rotation.set(-s.pitch,s.yaw,0,'YXZ')
 mirror.updateMatrixWorld();reflection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
 grounds.visible=false;allWater.forEach(o=>o.visible=false)
 gl.setRenderTarget(reflectTarget);gl.render(scene,mirror);gl.setRenderTarget(null)
 grounds.visible=true;allWater.forEach(o=>o.visible=true)}
 if(target.width!==w||target.height!==h)target.setSize(w,h)
 gl.setRenderTarget(target);gl.render(scene,camera);gl.setRenderTarget(null)
 finish.uniforms.invProj.value.copy(camera.projectionMatrixInverse)
 finish.uniforms.px.value.set(1/w,1/h)
 gl.render(post,ortho)
 return floors.slice(area*6,area*6+6).map((f,i)=>{let p=new V(f.position.x,f.position.y+1.79,2.93).project(camera);return [(p.x+1)*w*.5,(1-p.y)*h*.5]})
 }
 // Resolve actual balcony openings in world space, even on a non-active wing.
 const ray=new T.Raycaster()
 frame.pickRoom=(x,y)=>{
 ray.setFromCamera(new T.Vector2(x,y),camera)
 if(ray.ray.direction.z>=0||camera.position.z<5)return -1
 const pt=ray.ray.at((4-ray.ray.origin.z)/ray.ray.direction.z,new V())
 return floors.findIndex(f=>f.visible&&Math.abs(f.position.x-pt.x)<5.35&&pt.y>f.position.y&&pt.y<f.position.y+3.84)
 }
 frame.pickStaff=(x,y)=>{
 ray.setFromCamera(new T.Vector2(x,y),camera)
 return team.some(({human})=>{
 if(!human.visible||!human.parent.visible)return false
 const pt=human.localToWorld(new V(0,1.19,0))
 return ray.ray.intersectsBox(new T.Box3().setFromCenterAndSize(pt,new V(.72,1.42,.68)))
 })
 }
 frame.ready=ready;return frame
}




