export const categories=['Food','Stay','Transport','Activities','Shopping','Other']
export function check(ok,msg='Access denied'){if(!ok)throw Error(msg)}
export function str(x,max=70){check(typeof x==='string'&&x.trim()&&x.length<=max,'Check the required fields');return x.trim()}
export function cash(x){check(Number.isSafeInteger(x)&&x>0&&x<=1e11,'Enter a positive amount');return x}
export function create(p,u,id){
 let t={id,admin:u.id,members:[u],rows:[],events:[],closed:false}
 settings(t,p);return t
}
function settings(t,p){
 check(/^\d{4}-\d\d-\d\d$/.test(p.start)&&/^\d{4}-\d\d-\d\d$/.test(p.end)&&p.end>=p.start,'Check trip dates')
 check(['INR','USD','EUR','GBP','AED'].includes(p.currency))
 Object.assign(t,{name:str(p.name),destination:str(p.destination),start:p.start,end:p.end,budget:cash(p.budget),currency:p.currency})
}
export function totals(t){
 let deposits=0,spent=0,fund=0,by={},people=Object.fromEntries(t.members.map(m=>[m.id,{...m,deposit:0,paid:0,share:0}]))
 for(let r of t.rows){
 if(r.deleted||r.pending)continue
 if(r.kind==='Deposit'){deposits+=r.amount;people[r.owner].deposit+=r.amount;continue}
 spent+=r.amount;by[r.category]=(by[r.category]||0)+r.amount
 if(r.personal)people[r.owner].paid+=r.amount;else fund+=r.amount
 for(let [id,n] of Object.entries(r.split))people[id].share+=n
 }
 for(let m of Object.values(people))m.net=m.deposit+m.paid-m.share
 return {deposits,spent,balance:deposits-fund,people,by}
}
export function change(t,u,p,id){
 let admin=t.admin===u.id, member=k=>t.members.find(m=>m.id===k),a=p.action,msg,old=t.rows.find(r=>r.id===p.row&&!r.deleted),before,after
 check(!t.closed,'Trip is closed')
 if(a==='join'){if(member(u.id))return;t.members.push(u);msg='joined the trip'}
 else {
 check(member(u.id))
 if(a==='addMember'){
  check(admin)
  const name=str(p.name,36).replace(/\s+/g,' ')
  const key=value=>value.trim().replace(/\s+/g,' ').normalize().toLowerCase()
  check(!t.members.some(m=>key(m.name)===key(name)),'Name already in use. Add a surname or initial.')
  t.members.push({id:'manual-'+id,name,manual:true})
  msg='added '+name+' to the trip'
 }
 else if(a==='settings'){check(admin&&p.currency===t.currency);settings(t,p);msg='updated trip details'}
 else if(a==='close'){check(admin&&!t.rows.some(r=>r.pending&&!r.deleted),'Resolve pending deposits first');t.closed=true;msg='closed the trip'}
 else if(a==='transfer'||a==='remove'){
 check(admin&&member(p.target)&&p.target!==u.id)
 check(a!=='transfer'||!member(p.target).manual,'Only a signed-up member can become treasurer')
 msg=(a==='transfer'?'transferred admin rights to ':'removed ')+member(p.target).name
 if(a==='transfer')t.admin=p.target
 else{check(!t.rows.some(r=>r.owner===p.target||Object.hasOwn(r.split,p.target)),'Member has transaction history');t.members=t.members.filter(m=>m.id!==p.target)}
 }
 else if(a==='confirm'||a==='delete'){
 check(old&&(admin||a==='delete'&&old.owner===u.id&&(old.kind==='Expense'||old.pending)))
 before={...old}
 if(a==='confirm'){check(old.pending);old.pending=false}else old.deleted=true
 msg=(a==='confirm'?'confirmed ':'deleted ')+old.title+' · '+t.currency+' '+old.amount/100;after={...old}
 }
 else{
 check(a==='save'&&(!p.row||old&&(admin||old.owner===u.id&&old.kind==='Expense')))
 let expense=p.kind==='Expense',amount=cash(p.amount),owner=admin?p.owner:u.id
 check(member(owner)&&(!old||old.kind===p.kind)&&(expense||p.kind==='Deposit'))
 let split={}
 if(expense){
 check(categories.includes(p.category))
 let ids=Object.keys(p.split);check(ids.length&&ids.every(member),'Choose members')
 ids.forEach((k,i)=>split[k]=p.custom?cash(p.split[k]):Math.floor(amount/ids.length)+(i<amount%ids.length?1:0))
 check(Object.values(split).reduce((x,y)=>x+y,0)===amount,'Shares must add up to the expense')
 }
 check(Number.isFinite(Date.parse(p.date)),'Invalid date')
 let r={id:old?.id||id,kind:p.kind,title:expense?str(p.title):member(owner).name+'’s deposit',owner,amount,split,custom:!!p.custom,category:expense?p.category:str(p.method),date:p.date,personal:expense&&!!p.personal,pending:!expense,notes:String(p.notes||'').slice(0,500),receipt:p.receipt||''}
 check(!r.receipt||/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.receipt)&&r.receipt.length<1500000,'Choose a smaller JPG, PNG or WebP')
 if(old){before={...old};t.rows.splice(t.rows.indexOf(old),1)}
 t.rows.unshift(r);after={...r};msg=(old?'updated ':expense?'added ':'submitted ')+r.title+' · '+t.currency+' '+amount/100
 }}
 let s=totals(t)
 check(s.balance>=0,'Insufficient confirmed funds. Check the payment source.')
 if(after&&after.kind==='Expense'&&!after.personal&&s.balance<t.budget*.1)msg+=' · Low trip balance'
 t.events.unshift({id,time:Date.now(),msg:u.name+' '+msg,before,after,actor:u.id})
}
