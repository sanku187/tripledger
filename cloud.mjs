import {randomUUID,randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {create,check,str} from './public/model.mjs'
import {accountId,linkTrip,updateTrip,viewer,visibleTrip} from './membership.mjs'

const derive=promisify(scrypt)
const digest=x=>createHash('sha256').update(x).digest('hex')
export const schema=`
CREATE SCHEMA IF NOT EXISTS tripledger;
REVOKE ALL ON SCHEMA tripledger FROM PUBLIC;
CREATE TABLE IF NOT EXISTS tripledger.users (
 id text PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL, hash bytea NOT NULL
);
CREATE TABLE IF NOT EXISTS tripledger.sessions (
 token text PRIMARY KEY, uid text REFERENCES tripledger.users, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS tripledger.trips (
 id text PRIMARY KEY, code text UNIQUE NOT NULL, members text[] NOT NULL,
 name text NOT NULL, version text NOT NULL, data jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS tripledger.receipts (
 id text PRIMARY KEY, trip text REFERENCES tripledger.trips, image text NOT NULL
);
CREATE TABLE IF NOT EXISTS tripledger.limits (
 key text PRIMARY KEY, attempts int, expires timestamptz
);
ALTER TABLE tripledger.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tripledger.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tripledger.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE tripledger.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE tripledger.limits ENABLE ROW LEVEL SECURITY;`

export async function authenticate(db,p,ip){
 const email=str(p.email,180).toLowerCase()
 check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Check your email address')
 check(typeof p.password==='string'&&p.password.length>=8&&p.password.length<=150,'Use 8–150 characters')
 const rate=await db.query(`INSERT INTO tripledger.limits AS l VALUES ($1,1,now()+interval '10 minutes')
 ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN l.expires<now() THEN 1 ELSE l.attempts+1 END,
 expires=CASE WHEN l.expires<now() THEN excluded.expires ELSE l.expires END RETURNING attempts`,[digest(ip)])
 check(rate.rows[0].attempts<=60,'Too many sign-in attempts. Try again in 10 minutes.')
 let user=(await db.query('SELECT * FROM tripledger.users WHERE email=$1',[email])).rows[0]
 const id=user?.id||randomUUID()
 const hash=await derive(p.password,id,64)
 if(p.action==='register'){
  const name=str(p.name,36)
  const result=await db.query('INSERT INTO tripledger.users VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id,name',[id,email,name,hash])
  check(result.rows.length,'Email already registered')
  user=result.rows[0]
 }else check(user&&timingSafeEqual(hash,user.hash),'Incorrect email or password')
 const token=randomBytes(32).toString('hex')
 await db.query("INSERT INTO tripledger.sessions VALUES($1,$2,now()+interval '30 days')",[digest(token),id])
 await db.query('DELETE FROM tripledger.sessions WHERE expires<now()')
 await db.query('DELETE FROM tripledger.limits WHERE expires<now()')
 return token
}

// Call within a transaction. The row lock serializes concurrent trip changes.
export async function request(db,p,token){
 const one=async(q,args)=>(await db.query(q,args)).rows[0]
 const a=p.action
 if(a==='logout'){
  await db.query('DELETE FROM tripledger.sessions WHERE token=$1',[digest(token)])
  return {}
 }
 const u=token&&await one('SELECT id,name FROM tripledger.users JOIN tripledger.sessions ON uid=id WHERE token=$1 AND expires>now()',[digest(token)])
 if(!u){check(a==='state','Sign in again');return {}}
 let selected=p.trip
 if(a==='receipt'){
  const receipt=await one('SELECT image FROM tripledger.receipts r JOIN tripledger.trips t ON t.id=r.trip WHERE r.id=$1 AND $2=ANY(t.members)',[p.id,u.id])
  check(receipt)
  return receipt
 }
 if(a==='create'){
  const t=create(p,u,randomUUID())
  selected=t.id
  await db.query('INSERT INTO tripledger.trips VALUES($1,$2,$3,$4,$5,$6)',[t.id,randomUUID(),[u.id],t.name,randomUUID(),JSON.stringify(t)])
 }else if(!['state','login','register'].includes(a)){
  const personalTrip=linkTrip(p)
  const row=personalTrip
   ?await one('SELECT * FROM tripledger.trips WHERE id=$1 FOR UPDATE',[personalTrip])
   :a==='join'
   ?await one('SELECT * FROM tripledger.trips WHERE code=$1 FOR UPDATE',[str(p.code)])
   :await one('SELECT * FROM tripledger.trips WHERE id=$1 AND $2=ANY(members) FOR UPDATE',[str(selected),u.id])
  check(row,'Trip or invitation unavailable')
  const t=row.data
  selected=t.id
  const retained=a==='save'&&p.row&&t.rows.find(r=>r.id===p.row)?.receipt
  if(retained&&p.receipt===retained)p.receipt=''
  updateTrip(t,u,p)
  if(a==='save'){
   let path=retained||''
   if(p.receipt){
    const key=randomUUID()
    await db.query('INSERT INTO tripledger.receipts VALUES($1,$2,$3)',[key,t.id,p.receipt])
    path='/api/ledger?receipt='+key
   }
   t.rows[0].receipt=path
   t.events[0].after.receipt=path
  }
  const code=['remove','transfer'].includes(a)?randomUUID():row.code
  await db.query('UPDATE tripledger.trips SET code=$1,members=$2,name=$3,version=$4,data=$5 WHERE id=$6',
   [code,t.members.filter(m=>!m.manual).map(accountId),t.name,randomUUID(),JSON.stringify(t),t.id])
 }
 const list=(await db.query('SELECT id,name,version AS last FROM tripledger.trips WHERE $1=ANY(members) ORDER BY name,id',[u.id])).rows
 const current=list.find(x=>x.id===selected)||list[0]
 if(!current)return {u,list}
 if(a==='state'&&current.id===selected&&p.last===current.last)return {u,list,same:true}
 const row=await one('SELECT code,data FROM tripledger.trips WHERE id=$1 AND $2=ANY(members)',[current.id,u.id])
 check(row,'Trip unavailable')
 const trip=row.data
 if(a==='state'&&selected===trip.id&&p.last&&p.last===trip.events[0]?.id)return {u,list,same:true}
 return {u:viewer(trip,u),list,trip:visibleTrip(trip,u,row.code)}
}
