import {DatabaseSync} from 'node:sqlite'
import {randomUUID as uuid,scryptSync} from 'node:crypto'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {create,check,str} from './public/model.mjs'
import {membership,linkTrip,updateTrip,viewer,visibleTrip} from './membership.mjs'
const db=new DatabaseSync(process.env.DB||'ledger.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS users(id PRIMARY KEY,email UNIQUE,name,password);CREATE TABLE IF NOT EXISTS sessions(token PRIMARY KEY,uid,expires INTEGER);CREATE TABLE IF NOT EXISTS trips(id PRIMARY KEY,code UNIQUE,data)')
const sql=q=>db.prepare(q)
function api(req,res,p){
 let token=req.headers.cookie?.match(/(?:^|; )session=([\w-]+)/)?.[1]||'',a=p.action
 let u=sql('SELECT id,name FROM users JOIN sessions ON uid=id WHERE token=? AND expires>?').get(token,Date.now())
 if(a==='logout'){sql('DELETE FROM sessions WHERE token=?').run(token);return {}}
 if(a==='login'||a==='register'){
 let email=str(p.email,180).toLowerCase(),user=sql('SELECT * FROM users WHERE email=?').get(email)
 check(typeof p.password==='string'&&p.password.length>=8&&p.password.length<=150,'Use 8–150 characters')
 let id=user?.id||uuid(),hash=scryptSync(p.password,id,64).toString('hex')
 if(a==='register'){check(!user,'Email already registered');user={name:str(p.name,36)};sql('INSERT INTO users VALUES(?,?,?,?)').run(id,email,user.name,hash)}
 else check(user?.password===hash,'Incorrect email or password')
 token=uuid();sql('INSERT INTO sessions VALUES(?,?,?)').run(token,id,Date.now()+2592000000)
 res.setHeader('Set-Cookie','session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000'+(process.env.SECURE?'; Secure':''))
 u={id,name:user.name}
 }
 if(!u){check(a==='state','Sign in again');return {}}
 if(a==='create'){
 let t=create(p,u,uuid());p.trip=t.id
 sql('INSERT INTO trips VALUES(?,?,?)').run(t.id,uuid(),JSON.stringify(t))
 }else if(!['state','login','register'].includes(a)){
 const personalTrip=linkTrip(p)
 let row=a==='join'&&!personalTrip?sql('SELECT * FROM trips WHERE code=?').get(p.code):sql('SELECT * FROM trips WHERE id=?').get(personalTrip||p.trip)
 check(row,'Trip or invitation unavailable')
 let t=JSON.parse(row.data);p.trip=t.id
 updateTrip(t,u,p)
 sql('UPDATE trips SET data=?,code=? WHERE id=?').run(JSON.stringify(t),['remove','transfer'].includes(a)?uuid():row.code,t.id)
 }
 let list=[],trip
 for(let row of sql('SELECT * FROM trips').iterate()){
 let t=JSON.parse(row.data)
 if(!membership(t,u))continue
 list.push({id:t.id,name:t.name,last:t.events[0]?.id})
 if(!trip||t.id===p.trip)trip=visibleTrip(t,u,row.code)
 }
 if(a==='state'&&p.trip===trip?.id&&p.last&&p.last===trip?.events[0]?.id)return {u,list,same:true}
 return {u:viewer(trip,u),list,trip}
}
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
 try{
 let path=req.url.split('?')[0].slice(1)||'index.html'
 if(path==='api'){
 check(req.method==='POST'&&req.headers['content-type']==='application/json')
 let body='';req.setEncoding('utf8')
 for await(let chunk of req){body+=chunk;check(body.length<1700000,'File too large')}
 res.setHeader('Content-Type','application/json')
 res.end(JSON.stringify(api(req,res,JSON.parse(body))));return
 }
 let type={'index.html':'text/html','style.css':'text/css','app.mjs':'text/javascript','model.mjs':'text/javascript','lake.svg':'image/svg+xml','icon.svg':'image/svg+xml','manifest.webmanifest':'application/manifest+json','sw.js':'text/javascript'}[path]
 if(typeof type!=='string'){res.writeHead(404).end();return}
 res.setHeader('Content-Type',type);res.end(readFileSync('public/'+path))
 }catch(e){res.writeHead(400).end(JSON.stringify({error:e.message}))}
}).listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('TripLedger listening'))

