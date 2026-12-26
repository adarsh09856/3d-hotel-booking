export const rooms=[
 ['Palm Garden','Garden daybed',12500],['Lagoon Loft','Ocean bath',18500],['Horizon Suite','Infinity pool',24500],
 ['Coconut Court','Veranda swing',14500],['Monsoon Suite','Four-poster bed',19800],['Sky Retreat','Sunset plunge pool',28500]]
export const bay=i=>i<3?-5.58:5.58
export const number=i=>101+i%3*100+(i>=3?1:0)
export const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x))
export function exterior(a=.18,spread=0,r=32){
 return {x:r*Math.sin(a),y:13.6+spread*7,z:r*Math.cos(a),yaw:a,pitch:-.325,fov:47,wide:23,spread,open:1,night:0,room:2}}
export function suite(i,view=0){
 let [x,z,yaw,pitch]=[[1.54,-.5,.76,-.14],[1.04,-4.38,3.27,-.1],[1.24,2.73,3.32,-.17],[1.26,-1.04,1.86,-.11]][view]
 return {x:x+bay(i),y:i%3*4.3+1.53,z,yaw,pitch,room:i,fov:62,wide:24,night:0,open:1,spread:0}}
export function blend(a,b,t){let o={...a};for(let k in b)o[k]=k==='room'?b[k]:a[k]+(b[k]-a[k])*t;return o}
export function fly(start,i,u){
 const end=suite(i),base=i%3*4.3,bx=bay(i),a={...start,room:i},b={...end,x:bx+1.22,y:base+2.03,z:10.8,yaw:.045,pitch:-.081,fov:54},c={...end,x:bx+1.23,z:3.9,yaw:.13}
 const v=ease(u)*(.68+.32*u),k=1-v,res=blend(a,end,v)
 for(let key of ['x','y','z','yaw','pitch','fov','wide'])res[key]=a[key]*k*k*k+3*b[key]*k*k*v+3*c[key]*k*v*v+end[key]*v*v*v
 res.yaw=start.yaw*(1-ease(v*1.48))+end.yaw*ease((v-.4)/.6)+Math.atan2(-bx,start.z)*Math.sin(Math.PI*ease(v*1.55))
 res.spread=start.spread*(1-ease(u*2.4));return res
}
