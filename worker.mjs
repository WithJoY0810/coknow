import {fresh,workspace,apply,view} from './src/flow.mjs'
const MAX=12*1024*1024
const types=['image/png','image/jpeg','image/webp','video/mp4','video/webm','text/plain','application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/csv','application/zip']
const common={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}
const respond=(data,status=200)=>Response.json(data,{status,headers:common})
const fail=(status,error)=>respond({error},status)
async function bodyOf(req){
  if(!req.headers.get('content-type')?.startsWith('application/json'))throw Error('请求格式无效')
  if(Number(req.headers.get('content-length'))>MAX*1.45)throw Error('文件过大')
  const body=await req.text()
  if(body.length>MAX*1.45)throw Error('文件过大')
  return JSON.parse(body)
}
function attachment(action){
  const {mime,data}=action.file
  if(action.type!=='add'||!types.includes(mime)||typeof data!=='string')throw Error('不支持的附件')
  const bytes=atob(data)
  if(!bytes.length||bytes.length>MAX)throw Error('文件需为 12 MB 以内且非空')
  const buf=new Uint8Array(bytes.length)
  for(let i=0;i<bytes.length;i++)buf[i]=bytes.charCodeAt(i)
  action.attachment={mime,bytes:bytes.length}
  delete action.file
  return buf
}
async function workspaceKey(value){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}
export async function handle(req,env,assets){
  const url=new URL(req.url), path=url.pathname
  const owner=req.headers.get('oai-authenticated-user-id')

  if(req.method==='GET'&&Object.hasOwn(assets,path)){
    const [type,source]=assets[path]
    return new Response(source,{headers:{...common,'Content-Type':type+'; charset=utf-8'}})
  }
  if(!owner)return fail(401,'请先登录')
  if(!path.startsWith('/api/'))return fail(404,'页面不存在')
  if(req.method==='POST' && req.headers.get('Origin')!==url.origin)return fail(403,'来源无效')
  if(path==='/api/config')return respond({real:true,local:!!env.LOCAL,shared:!!env.SHARED,model:!!env.MODEL,display:env.DISPLAY||'',accountKey:await workspaceKey('account/'+owner)})
  const id=req.headers.get('X-Project')||'default'
  if(!/^(?:default|[a-f0-9-]{36})$/.test(id))return fail(404,'无此项目')
  const sql=(q,...args)=>env.DB.prepare(q).bind(...args)
  const insert=(key,doc)=>sql('INSERT OR IGNORE INTO projects (owner,id,state,revision) VALUES (?,?,?,0)',owner,key,JSON.stringify(doc)).run()
  const allowed=`(owner=? OR EXISTS (SELECT 1 FROM json_each(projects.state,'$.access') AS a WHERE json_extract(a.value,'$.account')=?))`
  const lookup=()=>sql('SELECT owner,state,revision FROM projects WHERE id=? AND '+allowed,id,owner,owner).first()
  const save=(row,key,doc)=>sql('UPDATE projects SET state=?,revision=revision+1 WHERE owner=? AND id=? AND revision=?',
    JSON.stringify(doc),row.owner,key,row.revision).run()
  if(path==='/api/projects'){
    if(req.method==='POST'){
      const fields=await bodyOf(req), project=crypto.randomUUID()
      await insert(project,workspace(fields.name,fields.goal,fields.rule,fields.displayName))
      return respond({id:project},201)
    }
    const data=await sql(`SELECT id,json_extract(state,'$.project.name') AS name,
      json_extract(state,'$.project.goal') AS goal,owner=? AS mine FROM projects
      WHERE id!='default' AND ${allowed} ORDER BY rowid DESC`,owner,owner,owner).all()
    return respond(data.results)
  }
  if(path==='/api/join'&&req.method==='POST'){
    const {code,displayName,role}=await bodyOf(req)
    const token=String(code||'').trim().toLowerCase(), name=String(displayName||'').trim()
    if(!/^[a-f0-9-]{36}$/.test(token))return fail(400,'请粘贴完整邀请码')
    if(!name||name.length>20)return fail(400,'请输入 1 至 20 字的姓名或昵称')
    const match=await sql("SELECT owner,id,state,revision FROM projects WHERE id!='default' AND json_extract(state,'$.invite.code')=?",token).first()
    if(!match)return fail(404,'邀请已使用或已撤销，请向负责人索取新邀请码')
    const doc=JSON.parse(match.state)
    if(doc.invite.expires<=Date.now())return fail(410,'邀请码已过期')
    if(match.owner===owner||doc.access.some(a=>a.account===owner))return respond({id:match.id})
    if(doc.members.some(m=>!m.left && m.name===name))return fail(400,'已有同名成员，请换个昵称')
    const member=crypto.randomUUID()
    doc.members.push({id:member,name,role:String(role||'').trim().slice(0,25)||'项目成员'})
    doc.access.push({account:owner,member})
    doc.invite=null
    const saved=await save(match,match.id,doc)
    return saved.meta.changes?respond({id:match.id}):fail(409,'项目已更新，请检查邀请码后重试')
  }
  let entry=await lookup()
  if(!entry&&id==='default'){await insert(id,fresh(true));entry=await lookup()}
  if(!entry)return fail(404,'项目不存在，或你没有访问权限')
  const {revision}=entry,doc=JSON.parse(entry.state)
  // Legacy projects were private simulations. Keep all imported content owner-only.
  if(id!=='default'&&!doc.access){
    doc.members=[{id:'jia',name:'我',role:'项目负责人'}]
    doc.demo=false;doc.custom=true;doc.access=[];doc.answers={}
    doc.items.forEach(i=>{i.owner='jia';i.to='private';i.personal=true})
    doc.needs.forEach(n=>n.owner='jia')
    doc.reviews.forEach(r=>{r.owner='jia';r.notify=false})
  }
  const who=id==='default'?(req.headers.get('X-Demo-User')||'ding'):
    entry.owner===owner?'jia':doc.access.find(a=>a.account===owner)?.member
  const key=item=>[encodeURIComponent(entry.owner),id,item.id].join('/')
  async function snap(state,rev){
    const data={...view(state,who),custom:!!state.custom,
      invite:who==='jia'&&state.custom&&state.invite?.expires>Date.now()?state.invite:null}
    // A different member's read-only progress cannot invalidate a pending write.
    // The viewer's own progress label is already included in tasks. SQL still
    // checks the full revision to keep concurrent writes atomic.
    const {me,progress,...visible}=data
    const token=rev===0?0:await workspaceKey(JSON.stringify([id,visible]))
    return {...data,revision:token}
  }
  const current=await snap(doc,revision)
  if(path.startsWith('/api/file/')&&req.method==='GET'){
    const file=current.items.find(x=>x.id===path.slice(10)&&x.attachment)
    if(!file)return fail(404,'附件不可用')
    const obj=await env.BUCKET.get(key(file))
    if(!obj)return fail(404,'附件不可用')
    return new Response(obj.body,{headers:{...common,'Content-Type':file.attachment.mime,'Content-Disposition':'attachment'}})
  }
  if(path!=='/api/data')return fail(404,'地址无效')
  if(req.method==='GET')return respond(current)
  if(req.method!=='POST')return fail(405,'请求方式不支持')
  const payload=await bodyOf(req)
  const {action}=payload
  if(!action||typeof action!=='object'||action.attachment)return fail(400,'无效请求')
  if(payload.revision!==current.revision)return fail(409,'项目已更新，请刷新后确认')
  const bytes=action.file?attachment(action):null
  const next=apply(doc,who,action), encoded=JSON.stringify(next)
  if(new TextEncoder().encode(encoded).length>1600000)return fail(413,'单个项目文字量已达上限，请新建项目')
  const added=bytes?key(next.items.at(-1)):null
  if(added)await env.BUCKET.put(added,bytes)
  const saved=await save(entry,id,next)
  if(!saved.meta.changes){
    if(added)await env.BUCKET.delete(added)
    return fail(409,'其他页面已更新项目，请刷新后确认')
  }
  for(const file of doc.items){
    if(file.attachment&&!next.items.some(x=>x.id===file.id))await env.BUCKET.delete(key(file))
  }
  return respond(await snap(next,revision+1))
}
export default {
  async fetch(req,env){
    try{return await handle(req,env,ASSETS)}
    catch(e){
      if(e instanceof SyntaxError||e instanceof TypeError||e.message.includes('D1_'))return fail(400,'无法处理，请核对资料或刷新后重试')
      return fail(400,/^[\u4e00-\u9fff]/.test(e.message)?e.message:'请求失败，请重试')
    }
  }
}
