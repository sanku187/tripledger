import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {handle} from './api/ledger.js'
import {schema} from './cloud.mjs'
import {totals} from './public/model.mjs'
import {mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const dir=await mkdtemp(join(tmpdir(),'ledger-test-'))
let pg
async function start(){
 pg=new PGlite(dir)
 await pg.exec(schema)
}
await start()
const db={query:(...args)=>pg.query(...args),connect:()=>({...db,release(){}})}
function client(){
 let cookie=''
 return async(action,params={},status=200)=>{
  const req={headers:{cookie,'content-type':'application/json'},method:'POST',body:{action,...params}}
  if(action==='image'){req.method='GET';req.url=params.url}
  let result
  const res={
   setHeader(k,v){if(k==='Set-Cookie')cookie=v.split(';')[0]},
   status(n){this.code=n;return this},
   json(d){result=d},send(d){result=d}
  }
  await handle(req,res,async()=>db)
  assert.equal(res.code,status,action+' '+JSON.stringify(result?.error))
  return result
 }
}
const a=client(), b=client(), outsider=client()
const admin={email:'a@example.com',name:'A',password:'only-for-testing'}
const u=(await a('register',admin)).u
const m=(await b('register',{...admin,email:'b@example.com',name:'B'})).u
await outsider('register',{...admin,email:'c@example.com'})
const t=(await a('create',{name:'Trip',destination:'Hill',start:'2026-01-01',end:'2026-01-03',currency:'INR',budget:100000})).trip
const trip=t.id
assert.equal((await b('join',{code:t.code})).trip.code,undefined)
const d=(await b('save',{trip,kind:'Deposit',amount:20000,method:'Cash',date:t.start})).trip.rows[0]
await b('confirm',{trip,row:d.id},400)
await a('confirm',{trip,row:d.id})
const expense={trip,kind:'Expense',title:'Taxi',amount:10001,date:t.start,category:'Transport',split:{[u.id]:1,[m.id]:1},receipt:'data:image/png;base64,YWJj'}
const saved=(await b('save',expense)).trip.rows[0]
await outsider('save',expense,400)
await outsider('image',{url:saved.receipt},400)
assert.equal((await a('image',{url:saved.receipt})).toString(),'abc')
await b('save',{...expense,row:saved.id,receipt:saved.receipt,amount:10002})
await a('logout')
assert.equal((await a('state',{trip})).u,undefined)
await pg.close()
await start()
await a('login',{...admin,password:'incorrect'},400)
const restored=(await a('login',admin)).trip
assert.equal(restored.rows[0].receipt,saved.receipt)
assert.equal(totals(restored).balance,9998)
assert.equal((await b('state',{trip})).trip.id,trip)
await b('addMember',{trip,name:'Guest'},400)
const guest=(await a('addMember',{trip,name:' Guest '})).trip.members.at(-1)
assert.equal(guest.manual,true)
assert.equal(guest.name,'Guest')
await a('addMember',{trip,name:'guest'},400)
await a('transfer',{trip,target:guest.id},400)
const deposit=(await a('save',{trip,owner:guest.id,kind:'Deposit',amount:10000,method:'Cash',date:t.start})).trip.rows[0]
await a('confirm',{trip,row:deposit.id})
await b('save',{...expense,receipt:'',amount:6000,split:{[guest.id]:1,[m.id]:1}})
const ledger=totals((await a('state',{trip})).trip)
assert.equal(ledger.people[guest.id].net,7000)
assert.equal(ledger.people[guest.id].share,3000)
await a('remove',{trip,target:guest.id},400)
await a('close',{trip})
await a('addMember',{trip,name:'Another guest'},400)
console.log('Manual members, permissions, deposits and expense splits passed')
await pg.close()
console.log('Postgres restart, login, permissions, receipts and shared balances passed')
