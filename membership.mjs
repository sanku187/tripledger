import {randomUUID} from 'node:crypto'
import {check,change} from './public/model.mjs'

export const accountId=m=>m.accountId||m.id
export const membership=(t,u)=>t.members.find(m=>!m.manual&&accountId(m)===u.id)
export function viewer(t,u){
 const member=t&&membership(t,u)
 return member?{id:member.id,name:u.name}:u
}
export function visibleTrip(t,u,code){
 const {links,...data}=t
 if(membership(t,u)?.id===t.admin)return {...data,code,links:links||{}}
 return data
}
export function linkTrip(p){
 if(p.action!=='join'||typeof p.code!=='string'||!p.code.startsWith('claim.'))return
 const parts=p.code.split('.')
 check(parts.length===3&&parts[1]&&parts[2],'Invalid personal link')
 return parts[1]
}
const normalize=name=>name.trim().replace(/\s+/g,' ').normalize().toLowerCase()
export function updateTrip(t,u,p){
 const current=membership(t,u)
 const target=t.members.find(m=>m.id===p.target)
 let msg
 if(linkTrip(p)){
  const entry=Object.entries(t.links||{}).find(([,link])=>link.code===p.code)
  const guest=entry&&t.members.find(m=>m.id===entry[0]&&m.manual)
  check(guest&&entry[1].expires>Date.now(),'This personal link has expired or was already used. Ask the admin for a new one.')
  check(!current,'This account already has a member in this trip. Sign in with a different account.')
  guest.accountId=u.id
  delete guest.manual
  delete t.links[guest.id]
  msg=guest.name+' linked their account'
 }else if(p.action==='makeLink'||p.action==='revokeLink'){
  check(current?.id===t.admin&&target?.manual,'Only the admin can manage links for manual members')
  t.links??={}
  if(p.action==='makeLink'){
   t.links[target.id]={code:'claim.'+t.id+'.'+randomUUID(),expires:Date.now()+48*3600000}
   msg=u.name+' created a personal link for '+target.name
  }else{
   delete t.links[target.id]
   msg=u.name+' revoked the personal link for '+target.name
  }
 }else{
  if(p.action==='join'){
   if(current)return
   check(!t.members.some(m=>m.manual&&normalize(m.name)===normalize(u.name)),
    'You may already be listed. Ask your admin for your personal link to keep your existing balance.')
  }else check(current)
  change(t,viewer(t,u),p,randomUUID())
  if(p.action==='transfer')delete t.links
  if(p.action==='remove'&&t.links)delete t.links[p.target]
  return
 }
 t.events.unshift({id:randomUUID(),time:Date.now(),msg,actor:membership(t,u).id})
}
