import pg from 'pg'
import {readFileSync} from 'node:fs'
import {rootCertificates} from 'node:tls'
import {schema,authenticate,request} from '../cloud.mjs'

let pool,ready
async function database(){
 if(!pool){
  const url=new URL(process.env.POSTGRES_URL||process.env.DATABASE_URL)
  for(const k of ['sslmode','ssl','sslcert','sslkey','sslrootcert'])url.searchParams.delete(k)
  const ca=[...rootCertificates,readFileSync(new URL('../supabase-ca.crt',import.meta.url),'utf8')]
  pool=new pg.Pool({connectionString:url.href,ssl:{ca,rejectUnauthorized:true},max:3,connectionTimeoutMillis:8000,idleTimeoutMillis:10000})
  pool.on('error',e=>console.error('Idle connection',e.code))
 }
 if(!ready)ready=pool.query(schema).catch(e=>{ready=null;throw e})
 await ready
 return pool
}

export async function handle(req,res,getDatabase=database){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 const fail=(status,error)=>res.status(status).json({error})
 const receipt=req.method==='GET'&&new URL(req.url,'https://localhost').searchParams.get('receipt')
 if(!receipt&&(req.method!=='POST'||req.headers['content-type']!=='application/json'))return fail(400,'Expected JSON')
 if(req.headers.origin&&req.headers.origin!=='https://'+req.headers.host)return fail(403,'Invalid origin')
 if(!receipt&&(!req.body||typeof req.body.action!=='string'||JSON.stringify(req.body).length>1700000))return fail(400,'Invalid submission')
 const p=receipt?{action:'receipt',id:receipt}:req.body
 if(!receipt&&p.action==='receipt')return fail(400,'Invalid request')
 let token=req.headers.cookie?.match(/(?:^|; )__Host-session=([a-f0-9]{64})/)?.[1]||''
 const login=['login','register'].includes(p.action)
 try{
  const db=await getDatabase()
  if(login)token=await authenticate(db,p,String(req.headers['x-real-ip']||'local'))
  const client=await db.connect()
  let data
  try{
   await client.query('BEGIN')
   data=await request(client,p,token)
   await client.query('COMMIT')
  }catch(e){await client.query('ROLLBACK');throw e}
  finally{client.release()}
  if(login||p.action==='logout')res.setHeader('Set-Cookie','__Host-session='+(login?token:'')+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age='+(login?2592000:0))
  if(receipt){
   const [header,body]=data.image.split(',')
   res.setHeader('Content-Type',header.slice(5,-7))
   return res.status(200).send(Buffer.from(body,'base64'))
  }
  return res.status(200).json(data)
 }catch(e){
  if(e.code||e instanceof TypeError||e instanceof SyntaxError){
   console.error('Database request failed',e.code||e.name)
   return fail(503,'Service unavailable. Check the database connection and try again.')
  }
  return fail(400,e.message)
 }
}
export default function handler(req,res){return handle(req,res)}
