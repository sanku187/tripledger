import assert from 'node:assert/strict'
import {totals} from './public/model.mjs'
process.env.DB=':memory:'
process.env.PORT='38647'
process.env.HOST='127.0.0.1'
await import('./local-server.mjs')
function client(){
 let cookie=''
 return async (action,p={},status=200)=>{
 const res=await fetch('http://127.0.0.1:38647/api',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({...p,action})})
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 const data=await res.json()
 assert.equal(res.status,status,data.error)
 return data
 }
}
const a=client(),b=client(),pwd={password:'test-1234'}
const admin=(await a('register',{...pwd,email:'a@example.org',name:'Admin'})).u
const member=(await b('register',{...pwd,email:'b@example.org',name:'Member'})).u
let {trip:t}=await a('create',{name:'Trip',destination:'Manali',currency:'INR',budget:200000,start:'2026-12-17',end:'2026-12-21'})
let trip=t.id
assert.equal((await b('state',{trip})).trip,undefined)
assert.equal((await b('join',{code:t.code})).trip.members.length,2)
const p={trip,kind:'Deposit',method:'Cash',date:t.start,amount:50000}
let d=(await b('save',p)).trip
assert.equal(totals(d).balance,0)
let row=d.rows[0].id
await b('confirm',{trip,row},400)
await a('confirm',{trip,row})
let expense={...p,kind:'Expense',title:'Lunch',amount:12001,category:'Food',split:{[member.id]:1,[admin.id]:1}}
await b('save',expense)
await b('save',{...expense,personal:true})
let state=totals((await a('state',{trip})).trip)
assert.equal(state.balance,37999)
assert.equal(state.spent,24002)
assert.equal(Object.values(state.people).reduce((n,m)=>n+m.net,0),state.balance)
await b('close',{trip},400)
const manual=(await a('addMember',{trip,name:'Chris'})).trip.members.at(-1)
await a('close',{trip})
const c=client()
await c('register',{...pwd,email:'chris@example.com',name:'Chris'})
const personal=(await a('makeLink',{trip,target:manual.id})).trip.links[manual.id].code
const linked=await c('join',{code:personal})
assert.equal(linked.u.id,manual.id)
assert.equal(linked.trip.members.length,3)
assert.equal((await c('state',{trip})).trip.closed,true)
await c('save',expense,400)
await b('save',expense,400)
console.log('Two-account workflow passed')
process.exit(0)
