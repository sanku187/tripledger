const preview=location.hostname.endsWith('.github.io')
import {create,change,totals,categories} from './model.mjs'
const $=s=>document.querySelector(s),dialog=$('dialog'),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),uid=()=>crypto.randomUUID(),day=(n=0)=>new Date(Date.now()+86400000*n-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
let user,trip,list=[],s,page='Overview',demo=true,admin,invite=location.hash.slice(1),busy=false,timer,receipt='',filter='',query=''
const paths={
Overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
Expenses:'M5 3v18l3-2 4 2 4-2 3 2V3l-3 2-4-2-4 2z M9 10h6m-6 4h4',
Deposits:'M3 7h17v13H3V6l14-3v4m4 5h-6v4h6z',
Members:'M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 3 0 7m1 4q4 1 3 6',
Settlement:'M3 7h18l-4-4M21 17H3l4 4',Reports:'M4 20V10m7 10V4m7 16v-7',
Notifications:'M4 17q2-3 2-8a6 6 0 0 1 12 0q0 5 2 8z M10 20q2 3 4 0',
Settings:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
plus:'M12 4v16M4 12h16',down:'M6 9l6 6 6-6',calendar:'M3 5h18v16H3z M3 10h18M8 3v4m8-4v4',pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
Food:'M4 3v6q3 4 6 0V3M7 3v18m11 0V3q-6 5-4 11h4',Stay:'M2 20V6m0 10h20v4M2 11h16q4 0 4 5M5 8h4v3',
Transport:'M4 17h16V9l-2-5H6L4 9zM4 10h16M6 17v3m12-3v3M7 14h1m8 0h1',
Activities:'M3 20l8-16 5 10 2-4 5 10z M8 10h6',Shopping:'M4 7h16l1 14H3zM9 10V6a3 3 0 0 1 6 0v4',Other:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18',
in:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',out:'M5 19L19 5M8 5h11v11',close:'M5 5l14 14M5 19L19 5',menu:'M3 6h18M3 12h18M3 18h18'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>',btn=(a,l,c='',v='')=>'<button type="button" class="'+c+'" data-a="'+a+'" data-v="'+esc(v)+'">'+l+'</button>',money=n=>new Intl.NumberFormat(trip.currency==='INR'?'en-IN':'en-US',{style:'currency',currency:trip.currency,minimumFractionDigits:n%100?2:0}).format(n/100),date=d=>new Date(d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'}),person=id=>trip.members.find(m=>m.id===id),avatar=m=>'<b class="avatar">'+esc(m.name.split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase())+'</b>',empty=x=>'<p class="empty">'+x+'</p>'
const colors=['#0e9c8a','#6487ec','#f5aa4c','#a47adf','#ec7f89','#87989d']
function sample(){
 user={name:'Arjun Mehta',id:'a'}
 trip=create({name:'Manali Getaway',destination:'Manali, India',currency:'INR',budget:6000000,start:day(-2),end:day(3)},user,'demo')
 ;['Priya Shah','Rohan Das','Neha Roy','Kabir Singh','Anya Rao'].forEach((name,i)=>trip.members.push({name,id:'bcdef'[i]}))
 let split=Object.fromEntries(trip.members.map(m=>[m.id,1]))
 function add(owner,amount,title,category,n=-1){
 let row=uid();change(trip,user,{action:'save',owner,amount:amount*100,title,category,kind:title?'Expense':'Deposit',method:'UPI',date:day(n),split},row)
 if(!title)change(trip,user,{action:'confirm',row},uid())
 }
 for(let m of trip.members.slice(0,5))add(m.id,8000,null,null,-2)
 add('a',8600,'Mountain View Hotel','Stay');add('c',2800,'Paragliding','Activities');add('b',3200,'Dinner at The Lazy Dog','Food');add('f',800);add('a',2400,'Cab to Solang Valley','Transport',0);add('d',1350,'Breakfast at Café 1947','Food',0)
 list=[trip]
}
function toast(x){clearTimeout(timer);$('#toast').textContent=x;timer=setTimeout(()=>$('#toast').textContent='',4200)}
function rows(data){return data.map(r=>{
 let i=categories.indexOf(r.category),c=colors[i]||'#099773'
 return btn('detail','<span class="tile" style="color:'+c+';background:'+c+'17">'+icon(i<0?'in':r.category)+'</span><span class="grow"><strong>'+esc(r.title)+'</strong><small>'+esc(i<0?r.category:person(r.owner).name+(r.personal?' · Personal':' · Trip fund'))+' · '+date(r.date)+'</small></span><strong class="'+(i<0?'green':'')+'">'+(r.pending?'Pending · ':i<0?'+':'−')+money(r.amount)+'</strong>','line',r.id)
 }).join('')||empty('No transactions yet')}
function chart(){
 let n=0,segments=[],legend=''
 categories.forEach((k,i)=>{if(!s.by[k])return
 let v=s.by[k]/s.spent*100
 segments.push(colors[i]+' '+n+'% '+(n+=v)+'%')
 legend+='<div class="flex"><i style="background:'+colors[i]+'"></i><span class="grow">'+k+'</span><strong>'+Math.round(v)+'%</strong></div>'
 })
 return '<article><h3>Spending by category</h3><div class="ring" style="background:conic-gradient('+(segments.join(',')||'#eee 0% 100%')+')"><div><small>Total spent</small><h3>'+money(s.spent)+'</h3></div></div><section>'+legend+'</section></article>'
}
const active=()=>trip.rows.filter(r=>!r.deleted)
function overview(){
 let m=trip.members
 return '<div class="banner"><small>'+icon('pin')+esc(trip.destination)+'</small><h1>'+esc(trip.name)+'</h1><div class="flex">'+icon('calendar')+date(trip.start)+' – '+date(trip.end)+', '+trip.end.slice(0,4)+'</div><div class="flex faces">'+m.slice(0,5).map(avatar).join('')+'<strong>'+m.length+' member'+(m.length===1?'':'s')+'</strong>'+(admin&&!trip.closed?btn('addMember',icon('plus')+' Add member','mini'):'')+'</div></div>'+
 '<div class="stats">'+[['Deposits','Available balance',s.balance,'In trip fund'],['in','Total deposits',s.deposits,'Confirmed deposits'],['out','Total expenses',s.spent,Math.round(s.spent/trip.budget*100)+'% of budget'],['Members','Per person',Math.round(s.spent/m.length),'Average spend']].map(([k,l,v,f])=>'<article><div class="flex"><span class="tile">'+icon(k)+'</span>'+l+'</div><h2>'+money(v)+'</h2><small>'+f+'</small></article>').join('')+'</div><div class="columns"><article><div class="flex"><h3 class="grow">Recent transactions</h3>'+btn('page','View all →','link','Transactions')+'</div>'+rows(active().slice(0,5))+'</article>'+chart()+'</div>'
}
function people(){return trip.members.map(m=>'<div class="line">'+avatar(m)+'<span class="grow"><strong>'+esc(m.name)+'</strong><small>'+(m.id===trip.admin?'Admin & treasurer':m.manual?'Manual · No login':m.accountId?'Account linked':'Member')+' · Deposited '+money(s.people[m.id].deposit)+'</small></span>'+(admin&&(!trip.closed||m.manual)&&m.id!==user.id?btn('manage','Manage','mini',m.id):'')+'</div>').join('')}
function manageMember(id){
 const m=person(id),link=trip.links?.[id]
 let body='<h3>'+esc(m.name)+'</h3>'
 if(m.manual){
  body+='<p>Share privately with this member only. Whoever uses the link first can access this trip and the member’s existing records.</p>'
  if(demo)body+='<p>Personal links are available in saved trips.</p>'
  else if(link&&link.expires>Date.now()){
   body+=input('url','Single-use personal link',location.origin+'/#'+link.code,'text','readonly')+
    '<p>Expires '+new Date(link.expires).toLocaleString()+'</p>'+btn('copy','Copy link','primary')+
    btn('makeLink','Replace link','',id)+btn('revokeLink','Revoke link','danger',id)
  }else body+=btn('makeLink','Create personal link','primary',id)
 }else if(!trip.closed)body+=btn('transfer','Make admin & treasurer','',id)
 if(!trip.closed)body+=btn('remove','Remove','danger',id)
 modal('Manage member',body)
}
function joinDialog(){
 const personal=invite.startsWith('claim.')
 const note=personal?'Link your signed-in account ('+esc(user.name)+') to the existing member. Only continue if this link was sent privately to you.':'Already listed by the admin? Ask for your personal link instead of using the general invitation.'
 modal(personal?'Link your account':'Join trip','<p>'+note+'</p>'+input('code','Invitation link or code',invite),'join',personal?'Link account':'Join trip')
}
function settlement(){
 return '<p>Shared cash held by '+esc(person(trip.admin).name)+' · '+money(s.balance)+'. Pay or collect through the treasurer.</p><div class="scroll"><table><tr><th>Member</th><th>Deposited</th><th>Personal</th><th>Share</th><th>Settlement</th></tr>'+Object.values(s.people).map(m=>'<tr><td>'+esc(m.name)+'</td><td>'+money(m.deposit)+'</td><td>'+money(m.paid)+'</td><td>'+money(m.share)+'</td><td class="'+(m.net>=0?'green':'')+'">'+(m.net>0?'Receive ':m.net<0?'Pay ':'Even ')+money(Math.abs(m.net))+'</td></tr>').join('')+'</table></div>'
}
function content(){
 if(page==='Overview')return overview()
 if(page==='Members')return '<article>'+(admin&&!trip.closed?btn('addMember',icon('plus')+' Add member','primary')+btn('invite','Invite by link'):'')+people()+'</article>'
 if(page==='Settlement')return '<article>'+shareButton('settlement')+settlement()+'</article>'
 if(page==='Reports')return '<article>'+btn('print','Print / PDF')+btn('csv','Export CSV')+shareButton('summary')+'<h3>Budget · '+money(trip.budget)+'</h3>'+settlement()+'</article><div class="columns"><article><h3>Daily expenses</h3>'+[...new Set(active().filter(r=>r.kind==='Expense').map(r=>r.date))].sort().map(d=>'<div class="line"><span class="grow">'+esc(d)+'</span>'+money(active().reduce((n,r)=>n+(r.kind==='Expense'&&r.date===d?r.amount:0),0))+'</div>').join('')+'</article>'+chart()+'</div>'
 if(page==='Notifications')return '<article>'+btn('notify','Enable device alerts')+'<p>Alerts work while this app is open.</p>'+trip.events.map(e=>btn('event','<span>'+esc(e.msg)+'<small>'+new Date(e.time).toLocaleString()+'</small></span>','line',e.id)).join('')+'</article>'
 if(page==='Settings')return '<article><h3>'+esc(trip.name)+'</h3><p>Budget '+money(trip.budget)+'</p>'+(admin&&!trip.closed?btn('settings','Edit trip')+btn('closeTrip','Close trip','danger'):'')+btn('theme','Switch light / dark mode')+btn('account',demo?'Sign in':'Log out')+'</article>'
 return '<article><input id="search" placeholder="Search transactions" value="'+esc(query)+'"><div id="results">'+results()+'</div></article>'
}
function results(){return rows(active().filter(r=>(page==='Transactions'||page===r.kind+'s')&&[r.title,r.category,person(r.owner).name,r.notes].join(' ').toLowerCase().includes(query.toLowerCase())))}
function render(){
 admin=trip?.admin===user?.id
 if(trip)s=totals(trip)
 let unread=trip?.events[0]?.id!==localStorage['seen'+trip?.id]&&trip?.events.length&&page!=='Notifications'
 if(page==='Notifications')localStorage['seen'+trip.id]=trip.events[0]?.id
 $('#app').innerHTML='<aside><div class="brand"><img src="./icon.svg">TripLedger</div>'+btn('switch','<span class="grow">'+esc(trip?.name||'Choose trip')+'</span>'+icon('down'),'switch')+'<small>WORKSPACE</small>'+['Overview','Expenses','Deposits','Members','Settlement','Reports','Notifications','Settings'].map(k=>btn('page',icon(k)+k+(k==='Notifications'&&unread?'<i></i>':''),page===k?'selected':'',k)).join('')+'<div class="bottom">'+btn('create',icon('plus')+' New trip')+btn('join','Join with code')+btn('account',avatar(user)+'<span>'+esc(user.name)+'<small>'+(preview?'Demo':demo?'Demo · Sign in':admin?'Admin & treasurer':'Account')+'</small></span>','line')+'</div></aside><main><header>'+btn('menu',icon('menu'),'mobile')+'<h2 class="grow">'+page+'</h2>'+btn('page',icon('Notifications')+(unread?'<i></i>':''),'bell','Notifications')+(preview?btn('account','Preview','mini'):demo?btn('register','Sign up','mini'):'')+'</header><div class="wrap">'+(trip?'<div class="flex actions"><span class="grow">'+(demo?'Sample trip · Changes reset on refresh':trip.closed?'Closed trip':admin?'Admin & treasurer':'Member')+'</span>'+(page==='Overview'?shareButton('summary'):'')+(trip.closed?'':btn('Deposit',icon('in')+' Add deposit')+btn('Expense',icon('plus')+' Add expense','primary'))+'</div>'+content():'<article><h2>Start your trip</h2>'+btn('create','Create trip','primary')+btn('join','Join trip')+'</article>')+'</div></main>'
}
function shareButton(kind,id=''){
 return btn('whatsapp','Share on WhatsApp','wa',kind+'|'+id)
}
function previewShare(value){
 const [kind,id]=value.split('|')
 const lines=['*'+trip.name+'*'+(demo?' (sample trip)':''),'']
 if(kind==='event'){
  const event=trip.events.find(e=>e.id===id)
  lines.push(event.msg,new Date(event.time).toLocaleString())
 }else if(kind==='row'){
  const row=trip.rows.find(r=>r.id===id)
  const owner=person(row.owner).name
  if(row.kind==='Deposit'){
   lines.push(row.pending?'*Deposit awaiting confirmation*':'*Confirmed deposit*',owner+' · '+money(row.amount))
  }else{
   const shares=Object.values(row.split)
   lines.push('*Expense* · '+row.title,money(row.amount)+' · '+row.category,
    'Paid by '+owner+' · '+(row.personal?'Personal money':'Trip fund'),
    'Split between '+shares.length+' member'+(shares.length===1?'':'s'))
   if(shares.length>1&&new Set(shares).size===1)lines.push(money(shares[0])+' each')
  }
  lines.push(row.date)
 }else if(kind==='settlement'){
  lines.push(trip.closed?'*Final settlement*':'*Current settlement*','Treasurer · '+person(trip.admin).name)
  for(const m of Object.values(s.people)){
   lines.push(m.name+' · '+(m.net===0?'Even':(m.net>0?'Receives ':'Pays ')+money(Math.abs(m.net))))
  }
 }else{
  lines.push('*Trip summary*','Confirmed deposits · '+money(s.deposits),'Expenses · '+money(s.spent))
 }
 lines.push('','Current trip balance · '+money(s.balance),'TripLedger')
 const message=lines.join('\n')
 modal('Share on WhatsApp','<div id="message">'+esc(message)+'</div><p>Check the details, then choose your group and tap Send in WhatsApp.</p>'+
  '<a class="wa open-wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text='+encodeURIComponent(message)+'">Open WhatsApp</a>'+btn('copyMessage','Copy message'))
}
function modal(title,body,action='',submit='Save'){
 dialog.innerHTML='<form><div class="flex"><h2 class="grow">'+title+'</h2>'+btn('dismiss',icon('close'),'link')+'</div>'+body+'<div id="error"></div>'+(action?'<button class="primary wide">'+submit+'</button>':'')+'</form>'
 dialog.querySelector('form').onsubmit=async e=>{
 e.preventDefault()
 let p=Object.fromEntries(new FormData(e.target));p.action=action
 if(p.amount){
 p.amount=Math.round(p.amount*100);p.receipt=receipt;p.split={}
 for(let el of dialog.querySelectorAll('[data-member]:checked'))p.split[el.dataset.member]=Math.round(100*el.parentNode.querySelector('input[type=number]').value)
 }
 if(p.budget)p.budget=Math.round(p.budget*100)
 if(p.code)p.code=p.code.trim().split('#').pop()
 await send(p)
 }
 dialog.showModal()
}
const input=(name,l,v='',type='text',extra='required')=>'<label>'+l+'<input name="'+name+'" type="'+type+'" value="'+esc(v)+'" '+(type==='number'?'step=".01" min=".01" ':'')+extra+'></label>',select=(name,l,arr,v)=>'<label>'+l+'<select name="'+name+'">'+arr.map(x=>{let k=x.id||x;return '<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(x.name||x)+'</option>'}).join('')+'</select></label>',hidden=(n,v)=>input(n,'',v,'hidden','').replace('<label>','<label hidden>')
function edit(kind,r={}){
 let ex=kind==='Expense';receipt=r.receipt||''
 modal((r.id?'Edit ':'Add ')+kind.toLowerCase(),hidden('kind',kind)+hidden('row',r.id||'')+(ex?input('title','Description',r.title):'')+input('amount','Amount ('+trip.currency+')',r.amount/100||'','number')+input('date','Date',r.date||day(),'date')+(admin?select('owner',ex?'Paid by':'Deposited by',trip.members,r.owner||user.id):'')+(ex?select('category','Category',categories,r.category)+select('personal','Payment source',[{id:'fund',name:'Trip fund'},{id:'personal',name:'Personal money'}],r.personal?'personal':'fund')+'<h3>Split between</h3><label><input type="checkbox" name="custom" '+(r.custom?'checked':'')+'> Custom amounts</label>'+trip.members.map(m=>'<label class="flex"><input type="checkbox" data-member="'+m.id+'" '+(!r.split||Object.hasOwn(r.split,m.id)?'checked':'')+'><span class="grow">'+esc(m.name)+'</span><input class="share" type="number" min="0" step=".01" value="'+(r.split?.[m.id]/100||'')+'"></label>').join(''):select('method','Payment method',['UPI','Cash','Bank transfer'],r.category))+input('notes','Notes (optional)',r.notes,'text','maxlength="500"')+'<label>Receipt (optional, under 1 MB)<input id="photo" type="file" accept="image/png,image/jpeg,image/webp"></label>','save',ex?'Save expense':'Submit for verification')
 $('#photo').onchange=async e=>{let f=e.target.files[0];if(!f)return
 let reader=new FileReader();dialog.querySelector('.wide').disabled=true;reader.onload=()=>{receipt=reader.result;dialog.querySelector('.wide').disabled=false};reader.readAsDataURL(f)}
}
function summary(r){return r?'<h3>'+esc(r.title)+' · '+money(r.amount)+'</h3><p>'+esc(r.date)+' · '+esc(person(r.owner)?.name)+' · '+esc(r.category)+' · '+(r.deleted?'Deleted':r.pending?'Pending':r.kind==='Deposit'?'Confirmed':r.personal?'Personal':'Trip fund')+'</p>'+Object.entries(r.split).map(([k,n])=>'<p>'+esc(person(k)?.name)+' · '+money(n)+'</p>').join('')+'<p>'+esc(r.notes)+'</p>'+(r.receipt?'<img class="receipt" src="'+esc(r.receipt)+'">':''):''}
function auth(reg){
 const hint=invite.startsWith('claim.')?'<p>Sign in or create an account to link your existing trip records. You’ll confirm before linking.</p>':''
 modal(reg?'Create account':'Sign in',hint+(reg?input('name','Full name'):'')+input('email','Email','','email')+input('password','Password','','password','required minlength="8"')+btn(reg?'login':'register',reg?'Already registered? Sign in':'Create an account','link'),reg?'register':'login',reg?'Create account':'Sign in')
}
document.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;$('#results').innerHTML=results()}})
document.addEventListener('click',async e=>{
 let b=e.target.closest('[data-a]');if(!b)return
 let {a,v}=b.dataset,r=trip?.rows.find(x=>x.id===v)
 if(a==='menu')return $('aside').classList.toggle('open')
 $('aside').classList.remove('open')
 if(preview&&['account','register','login','invite','create','join'].includes(a))return modal('Online preview','<p>This sample trip resets when you refresh. Shared accounts and invitations require a connected server.</p>')
 if(a==='dismiss')return dialog.close()
 if(a==='whatsapp')return previewShare(v)
 if(a==='copyMessage'){
  const message=$('#message')
  try{await navigator.clipboard.writeText(message.textContent);b.textContent='Copied'}
  catch{window.getSelection().selectAllChildren(message);b.textContent='Copy the selected message'}
  return
 }
 if(a==='page'){if(!trip)return;page=v;query='';render();scrollTo(0,0);return}
 if(a==='login'||a==='register'||a==='account'&&demo)return auth(a==='register')
 if(a==='account')return modal('Log out?', '', 'logout','Log out')
 if(a==='Expense'||a==='Deposit')return edit(a)
 if(a==='edit')return edit(r.kind,r)
 if(a==='detail')return modal('Transaction',summary(r)+shareButton('row',v)+(trip.closed?'':(r.pending&&admin?btn('confirm','Confirm receipt','primary',v):'')+(admin||r.owner===user.id&&r.kind==='Expense'?btn('edit','Edit','',v):'')+(admin||r.owner===user.id&&(r.pending||r.kind==='Expense')?btn('delete','Delete','danger',v):'')))
 if(a==='confirm'||a==='delete')return modal(a==='delete'?'Delete transaction?':'Confirm money received?',hidden('row',v)+summary(r),a,'Confirm')
 if(a==='event'){let x=trip.events.find(x=>x.id===v);return modal('Activity history',esc(x.msg)+shareButton('event',v)+(x.before?'<hr>Before'+summary(x.before):'')+(x.after?'<hr>After'+summary(x.after):''))}
 if(a==='theme'){localStorage.theme=document.body.classList.toggle('dark')?'dark':'';return}
 if(a==='switch')return modal('Your trips',list.map(m=>btn('choose',esc(m.name),'line',m.id)).join('')+btn('create','New trip','primary')+btn('join','Join trip'))
 if(a==='choose'){page='Overview';if(demo){dialog.close();render();return}return send({action:'state',trip:v})}
 if(a==='notify'){if(!window.Notification||!navigator.serviceWorker)return toast('Device alerts unavailable');return toast(await Notification.requestPermission())}
 if(a==='print')return print()
 if(a==='csv'){
 let data=[['Date','Type','Description','Amount','Currency','Member','Source','Category','Status','Notes'],...active().map(x=>[x.date,x.kind,x.title,x.amount/100,trip.currency,person(x.owner).name,x.kind==='Deposit'?x.category:x.personal?'Personal':'Fund',x.category,x.pending?'Pending':'Confirmed',x.notes])]
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+data.map(row=>row.map(x=>'"'+String(x).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));link.download='TripLedger.csv';link.click();return
 }
 if(demo&&['create','join','invite'].includes(a))return auth(true)
 if(a==='join')return joinDialog()
 if(a==='invite')return modal('Invite members','<p>Anyone with this private link can join.</p>'+input('url','Invitation link',location.origin+'/#'+trip.code,'text','readonly')+btn('copy','Copy link','primary'))
 if(a==='copy'){let el=dialog.querySelector('input');el.select();try{await navigator.clipboard.writeText(el.value);toast('Copied')}catch{toast('Copy the selected link')}return}
 if(a==='addMember')return modal('Add member',input('name','Member name','','text','required maxlength="36" autofocus')+'<p>No account needed. To give this person access later, select Manage and create a personal link.</p>','addMember','Add member')
 if(a==='manage')return manageMember(v)
 if(a==='makeLink'||a==='revokeLink')return send({action:a,target:v})
 if(a==='transfer'||a==='remove')return modal(a==='remove'?'Remove member?':'Transfer admin role?',hidden('target',v)+esc(person(v).name)+' · This resets the invite link.',a,'Confirm')
 if(a==='closeTrip')return modal('Close trip?','All records will become permanently read-only.','close','Close trip')
 if(a==='create'||a==='settings'){
 let x=a==='create'?{}:trip
 modal(x.id?'Edit trip':'Create trip',input('name','Trip name',x.name)+input('destination','Destination',x.destination)+input('start','Start date',x.start||day(),'date')+input('end','End date',x.end||day(3),'date')+input('budget','Total budget',x.budget/100||'','number')+select('currency','Currency',x.id?[x.currency]:['INR','USD','EUR','GBP','AED']),a)
 }
})
async function send(p,poll=false){
 if(busy){if(!poll)toast('Still syncing. Try again in a moment.');return}
 busy=true
 try{
 if(demo&&!['login','register','state'].includes(p.action)){
 let copy=structuredClone(trip);change(copy,user,{...p,personal:p.personal==='personal'},uid());trip=copy;list=[trip]
 }else{
 if(p.personal)p.personal=p.personal==='personal'
 let res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({trip:trip?.id||localStorage.trip,...p})}),data=await res.json()
 if(data.error)throw Error(data.error)
 if(!data.u){demo=true;sample();page='Overview';if(poll)toast('Session expired. Sign in again to save changes.')}
 else{
 if(poll){
 for(let x of data.list)if(x.last&&list.find(y=>y.id===x.id)?.last!==x.last){
 let message=x.id===data.trip?.id&&data.trip.events[0]?data.trip.events[0].msg:x.name+' · New activity'
 toast(message);if(window.Notification?.permission==='granted')navigator.serviceWorker?.ready.then(reg=>reg.showNotification('TripLedger',{body:message}))
 }
 if(data.same){list=data.list;return}
 }
 demo=false;user=data.u;list=data.list;trip=data.trip;localStorage.trip=trip?.id||''
 if(['create','join','login','register'].includes(p.action))page='Overview'
 if(p.action==='join'){if(p.code.startsWith('claim.'))toast('Account linked. Your previous records are available.');invite='';history.replaceState(null,'','/')}
 }}
 if(!poll)dialog.close()
 if(p.action==='addMember'){page='Members';toast('Member added')}
 render()
 if(p.action==='makeLink'||p.action==='revokeLink')manageMember(p.target)
 else if(invite&&!poll&&['state','register','login'].includes(p.action)){if(demo)auth(!invite.startsWith('claim.'));else joinDialog()}
 }catch(e){if(dialog.open)$('#error').textContent=e.message;else toast(e.message)}
 finally{busy=false}
}
document.body.className=localStorage.theme||''
window.addEventListener('hashchange',()=>{
 invite=location.hash.slice(1)
 if(invite){if(demo)auth(!invite.startsWith('claim.'));else joinDialog()}
})
navigator.serviceWorker?.register('./sw.js')
sample();render();if(!preview)send({action:'state'})
setInterval(()=>{if(!demo&&!dialog.open&&document.activeElement.id!=='search')send({action:'state',last:list.find(x=>x.id===trip?.id)?.last},true)},8000)

