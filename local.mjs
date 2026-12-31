// Local adapter for the same workspace and membership checks as the hosted app.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,mkdirSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {handle} from './worker.mjs'
const derive=promisify(scrypt)
const root=fileURLToPath(new URL('.',import.meta.url))
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
export async function serve({dir=join(root,'.local','workspace'),port=4173,suggest,publicOrigin=process.env.COKNOW_PUBLIC_ORIGIN}={}){
  if(publicOrigin && (!publicOrigin.startsWith('https://')||new URL(publicOrigin).origin!==publicOrigin))throw Error('COKNOW_PUBLIC_ORIGIN 应为完整 HTTPS 站点来源，不带路径')
  const secure=publicOrigin?'; Secure':''
  mkdirSync(dir,{recursive:true})
  const db=new DatabaseSync(join(dir,'coknow.db'))
  db.exec(readFileSync(join(root,'drizzle/0000_projects.sql'),'utf8').replace('CREATE TABLE projects','CREATE TABLE IF NOT EXISTS projects'))
  db.exec('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash BLOB NOT NULL); CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, person TEXT NOT NULL, expires INTEGER NOT NULL)')
  const DB={prepare:q=>({bind:(...args)=>({
    first:()=>db.prepare(q).get(...args),all:()=>({results:db.prepare(q).all(...args)}),
    run:()=>({meta:db.prepare(q).run(...args)})
  })})}
  const dest=k=>join(dir,Buffer.from(k).toString('base64url')+'.bin')
  const BUCKET={put:(k,v)=>writeFileSync(dest(k),v),get:k=>existsSync(dest(k))?{body:readFileSync(dest(k))}:null,delete:k=>rmSync(dest(k),{force:true})}
  const assets={}
  for(const file of ['index.html','app.js','style.css','art.js','guide-art.js','files.js','evidence.js','word.js','mark.svg','art.svg']){
    assets[file==='index.html'?'/':'/'+file]=[{html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}[file.split('.').pop()],readFileSync(join(root,'public',file))]
  }
  async function route(req,res){
    const path=req.url.split('?')[0],origin=publicOrigin||'http://'+req.headers.host
    if((publicOrigin?req.headers.host!==new URL(publicOrigin).host:!['127.0.0.1','localhost'].includes(req.headers.host.split(':')[0]))||(req.method!=='GET'&&req.headers.origin!==origin))return json({error:'来源无效'},403)
    const sid=req.headers.cookie?.match(/(?:^|; *)ck_session=([a-f0-9]{64})/)?.[1]||''
    const user=db.prepare('SELECT users.id,users.name FROM users JOIN sessions ON users.id=sessions.person WHERE key=? AND expires>?').get(sid,Date.now())
    const headers=new Headers(req.headers)
    headers.delete('oai-authenticated-user-id')
    if(user)headers.set('oai-authenticated-user-id',user.id)
    const chunks=[]
    let size=0
    for await(const chunk of req){
      if((size+=chunk.length)>18500000)return json({error:'文件太大'},413)
      chunks.push(chunk)
    }
    const body=size?Buffer.concat(chunks):undefined
    if(path==='/api/config'&&!user)return json({login:true,local:true,real:true})
    if(path==='/api/session'&&req.method==='POST'){
      const d=JSON.parse(body)
      if(d.kind==='out'){
        db.prepare('DELETE FROM sessions WHERE key=?').run(sid)
        res.setHeader('Set-Cookie','ck_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'+secure)
        return json({ok:true})
      }
      const name=String(d.name||'').trim(), password=String(d.password||'')
      if(!name||name.length>20||password.length<8||password.length>256)return json({error:'用户名限 1 至 20 字，密码需 8 至 256 位'},400)
      const old=db.prepare('SELECT * FROM users WHERE name=?').get(name)
      const salt=old?.salt||randomBytes(16).toString('hex')
      const hash=await derive(password,salt,64)
      let id=old?.id
      if(d.kind==='register'){
        id=crypto.randomUUID()
        if(!db.prepare('INSERT OR IGNORE INTO users VALUES (?,?,?,?)').run(id,name,salt,hash).changes)return json({error:'该用户名已注册，请登录'},400)
      }else if(!old||!timingSafeEqual(old.hash,hash))return json({error:'用户名或密码不正确'},400)
      const session=randomBytes(32).toString('hex')
      db.prepare('DELETE FROM sessions WHERE key=? OR expires<=?').run(sid,Date.now())
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(session,id,Date.now()+604800000)
      res.setHeader('Set-Cookie','ck_session='+session+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800'+secure)
      return json({ok:true})
    }
    if(user&&path==='/api/suggest'&&req.method==='POST'&&suggest){
      const data=JSON.parse(body)
      if(data.consent!==true||!data.content?.trim()||data.content.length>8000)return json({error:'请确认选中的片段'},400)
      try{return json({suggestion:await suggest(data.content)})}catch{return json({error:'模型不可用，请检查本机 Ollama'},503)}
    }
    return handle(new Request(origin+path,{method:req.method,headers,body}),{DB,BUCKET,LOCAL:true,SHARED:!!publicOrigin,DISPLAY:user?.name,MODEL:!!suggest},assets)
  }
  const server=createServer(async(req,res)=>{
    try{
      const r=await route(req,res)
      res.writeHead(r.status,Object.fromEntries(r.headers))
      res.end(Buffer.from(await r.arrayBuffer()))
    }catch(e){
      if(res.headersSent)return res.end()
      res.writeHead(400,{'Content-Type':'application/json'})
      res.end(JSON.stringify({error:/^[\u4e00-\u9fff]/.test(e.message)?e.message:'请求失败，请检查输入'}))
    }
  })
  await new Promise((ok,no)=>server.once('error',no).listen(port,'127.0.0.1',ok))
  return {url:publicOrigin||'http://127.0.0.1:'+server.address().port,stop:()=>new Promise(resolve=>{
    server.close(()=>{db.close();resolve()})
    // Release unused browser preconnections as well as keep-alive sockets.
    server.closeAllConnections()
  })}
}
