// Browser-only demo for static hosting. No staff credentials or transactions.
export function preview(d,{day,rooms,menu}){
 const key='resort-demo-v2'
 const stays=JSON.parse(localStorage.getItem(key)||'[]')
 const now=Date.now(),id=()=>crypto.randomUUID().slice(0,8).toUpperCase()
 const check=(condition,message='That action is unavailable.')=>{if(!condition)throw Error(message)}
 const dates=()=>{const n=(Date.parse(d.departure)-Date.parse(d.arrival))/86400000
 check(d.arrival>=day()&&n>=1&&n<=60,'Choose one to 60 nights, beginning today or later.');return n}
 const busy=()=>stays.filter(s=>['Reserved','In house'].includes(s.status)&&s.arrival<d.departure&&s.departure>d.arrival).map(s=>s.room)
 if(d.action==='available'){dates();return {busy:busy()}}
 for(const s of stays){
 for(const j of s.jobs)if(j.status!=='Cancelled')j.status=['Requested','Preparing','On the way','Delivered'][Math.min(3,Math.floor((now-j.created)/4500))]||'Requested'
 }
 if(d.action==='reserve'){
 const n=dates()
 check(!busy().includes(d.room),'This suite is already reserved.')
 check(d.guest.trim().length>0,'Enter a first name.')
 const amount=n*rooms[d.room][2]+(d.cruise?2000*d.guests:0)
 stays.unshift({id:id(),room:d.room,guest:d.guest.trim(),guests:d.guests,cruise:d.cruise,arrival:d.arrival,departure:d.departure,amount,status:'Reserved',jobs:[]})
 }else if(d.action!=='list'){
 const s=stays.find(v=>v.id===d.id);check(s)
 if(d.action==='checkin'){check(s.status==='Reserved'&&s.arrival<=day()&&s.departure>day());s.status='In house'}
 else if(d.action==='cancel'){check(s.status==='Reserved');s.status='Cancelled'}
 else{
 check(s.status==='In house')
 if(d.action==='order')s.jobs.unshift({id:id(),created:now,item:d.item,qty:d.qty,cost:menu[d.item][1]*d.qty,status:'Requested',worker:'Simulated service'})
 else if(d.action==='void'){let j=s.jobs.find(a=>a.id===d.job);check(j?.status==='Requested','This request is in progress.');j.status='Cancelled'}
 else if(d.action==='checkout'){
 check(s.jobs.every(j=>['Delivered','Cancelled'].includes(j.status)),'Complete or cancel open service requests first.');s.status='Checked out'
 }else check(false)
 }
 }
 for(let s of stays)s.total=s.amount+s.jobs.reduce((a,j)=>a+(j.status==='Cancelled'?0:j.cost),0)
 localStorage.setItem(key,JSON.stringify(stays))
 return {stays}
}

