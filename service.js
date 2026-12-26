import {preview} from './browser.js'
const catalog=await fetch('./catalog.json',{cache:'no-store'})
export const connected=catalog.headers.get('X-Resort-Mode')==='local'
export const {rooms,menu,wings}=await catalog.json()
export const money=n=>'₹'+n.toLocaleString('en-IN')
export const num=i=>101+i%3*100+Math.floor(i/3)
export const escape=v=>String(v).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
export function day(delta=0){return new Date(Date.now()+19800000+delta*86400000).toISOString().slice(0,10)}
export async function request(data,staff){
 if(!connected){
 if(staff)throw Error('Staff access requires the local resort server.')
 return preview(data,{day,rooms,menu})
 }
 let response
 try{response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json',...(staff?{'X-Staff':staff}:{})},body:JSON.stringify(data)})}catch{throw Error('Start the local server with Start.cmd and try again.')}
 if(!response.headers.get('Content-Type')?.includes('json'))throw Error('Open this site through Start.cmd to use reservations.')
 const body=await response.json()
 if(body.error)throw Error(body.error)
 return body
}
export const btn=(act,text,attrs='')=>'<button data-do="'+act+'" '+attrs+'>'+text+'</button>'
export function orders(s,staff=false){
 return s.jobs.map(j=>{
 const [food,,team]=menu[j.item],next={'Requested':'Accept','Preparing':'Dispatch','On the way':'Deliver'}[j.status]
 const attrs='data-job="'+j.id+'" data-expected="'+j.status+'"'
 return '<div class="line"><b>'+j.qty+' × '+food+'</b><span>'+money(j.cost)+'</span><p>'+team+' · '+escape(j.worker||'Unassigned')+' · '+j.status+'</p><nav>'+(staff&&next?btn('advance',next,attrs):'')+((staff&&next)||j.status==='Requested'?btn('void','Cancel request',attrs):'')+'</nav></div>'
 }).join('')
}
export function bill(s){
 const nights=(Date.parse(s.departure)-Date.parse(s.arrival))/86400000
 return '<div class="line"><b>'+nights+' night'+(nights===1?'':'s')+' · '+s.guests+' guest'+(s.guests===2?'':'s')+'</b><span>'+money(nights*rooms[s.room][2])+'</span></div>'+(s.cruise?'<div class="line">Sunset cruise<span>'+money(s.guests*2000)+'</span></div>':'')+orders(s)+'<div class="line total">Total<span>'+money(s.total)+'</span></div>'
}
export function actions(s){
 if(s.status==='Reserved')return (day()>=s.arrival&&day()<s.departure?btn('checkin','Check in'): '<p>Arrival · '+s.arrival+'</p>')+btn('cancel','Cancel stay')
 if(s.status==='In house')return btn('checkout','Check out')
 return ''
}
