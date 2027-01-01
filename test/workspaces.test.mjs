import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {handle} from '../worker.mjs'
import {compareFacts,view,apply,workspace} from '../src/flow.mjs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {start} from './host.mjs'
import {serve} from '../local.mjs'
import {randomUUID} from 'node:crypto'

test('只对比明确的同名字段，保留原句，不猜测提议和重复项',()=>{
  assert.equal(compareFacts('截止时间：周五','截止时间：周五'),undefined)
  assert.equal(compareFacts('截止时间：周五','截止时间：暂定周六'),undefined)
  assert.equal(compareFacts('地点：一楼\n地点：二楼','地点：三楼'),undefined)
  const state=workspace('展示','','截止时间：周五')
  const data=apply(state,'jia',{type:'add',item:{kind:'script',content:'截止时间：周四\n展示需要登录截图。',version:'V1',build:'',title:'讲解稿',to:'all'}})
  const result=view(data,'jia')
  assert.equal(result.conflicts[0].expected,'截止时间：周五')
  assert.equal(result.tasks[0].query,'登录')
  assert.throws(()=>view(data,'yi'),/有效成员/)
  assert.throws(()=>apply(data,'jia',{type:'reset'}))
})
test('本机多项目切换后仍可取回，团队入口不接受其他项目',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'coknow-'))
  const local=await start({dir}),team=await start({dir,demo:false})
  t.after(async()=>{await local.stop();await team.stop();await rm(dir,{recursive:true,force:true})})
  const {id}=await (await fetch(local.url+'/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'第二个项目'})})).json()
  const get=async (server,key)=> (await fetch(server.url+'/api/data',{headers:{'X-Project':key,Authorization:'Bearer '+server.keys.jia}})).json()
  assert.equal((await get(local,id)).project.name,'第二个项目')
  assert.equal((await get(local,'default')).items.length,3)
  assert.notEqual((await get(team,id)).project.name,'第二个项目')
})
test('云端按账户隔离，冲突写入返回 409，撤回后删除附件',async t=>{
  const db=new DatabaseSync(':memory:'),files=new Map()
  t.after(()=>db.close())
  db.exec(readFileSync('drizzle/0000_projects.sql','utf8'))
  const env={BUCKET:{put:(k,v)=>files.set(k,{body:v}),get:k=>files.get(k),delete:k=>files.delete(k)},
    DB:{prepare:q=>({bind:(...params)=>({
      first:()=>db.prepare(q).get(...params),all:()=>({results:db.prepare(q).all(...params)}),
      run:()=>({meta:db.prepare(q).run(...params)})
    })})}}
  const call=(owner,path,id='default',body,who='jia')=>handle(new Request('https://local.test/api/'+path,{
    method:body?'POST':'GET',headers:{origin:'https://local.test','content-type':'application/json',
      'oai-authenticated-user-id':owner,'x-project':id,'x-demo-user':who},body:body?JSON.stringify(body):undefined
  }),env,{})
  assert.equal((await call('','data')).status,401)
  const {id}=await (await call('u','projects','default',{name:'演示'})).json()
  assert.equal((await call('v','data',id)).status,404)

  const owner=await (await call('u','data',id,undefined,'ding')).json()
  assert.equal(owner.me,'jia')
  assert.equal(owner.members.length,1)
  assert.equal(owner.demo,false)
  const invite=await (await call('u','data',id,{revision:0,action:{type:'invite'}})).json()
  const code=invite.invite.code
  assert.equal((await call('v','join',id,{code,displayName:'阿文'})).status,200)
  assert.equal((await call('z','join',id,{code,displayName:'小林'})).status,404)
  const person=await (await call('v','data',id)).json()
  assert.notEqual(person.me,'jia')
  assert.equal(person.invite,null)
  assert.equal(person.access,undefined)
  const upload={revision:person.revision,action:{type:'add',file:{mime:'image/png',data:'T0s='},item:{title:'测试',version:'V1',build:'',kind:'image',content:'',to:person.me}}}
  const res=await (await call('u','data',id,upload)).json()
  const path='file/'+res.items[0].id
  assert.equal((await call('u','data',id,upload)).status,409)
  assert.equal(await (await call('v',path,id,undefined,'yi')).text(),'OK')
  assert.equal((await call('z',path,id,undefined,'bing')).status,404)
  await call('u','data',id,{revision:res.revision,action:{type:'remove',id:res.items[0].id}})
  assert.equal(files.size,0)
  assert.equal((await call('v',path,id)).status,404)
})
async function accounts(t){
  const dir=await mkdtemp(join(tmpdir(),'coknow-team-'))
  const app=await serve({dir,port:0})
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true})})
  async function connect(name){
    let cookie=''
    const password=randomUUID()
    const send=async (path,body,id='default',who='jia')=>{
      const response=await fetch(app.url+'/api/'+path,{
        method:body?'POST':'GET',headers:{cookie,origin:app.url,'content-type':'application/json',
          'x-project':id,'x-demo-user':who,'oai-authenticated-user-id':'ignore-client'},
        body:body?JSON.stringify(body):undefined
      })
      if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
      return response
    }
    const login=kind=>send('session',{kind,name,password})
    assert.equal((await login('register')).status,200)
    const read=async id=>(await send('data',null,id)).json()
    const act=async (id,action)=>send('data',{revision:(await read(id)).revision,action},id)
    return {send,read,act,login}
  }
  const a=await connect('小杨'), b=await connect('小周')
  const {id}=await (await a.send('projects',{name:'答辩',displayName:'小杨'})).json()
  return {a,b,id,connect}
}
test('两个独立账户登录、交付附件、验收反馈、退出重登并撤回',async t=>{
  const {a,b,id}=await accounts(t)
  assert.equal((await a.read(id)).items.length,0)
  assert.equal((await b.send('data',null,id)).status,404)
  const link=(await (await a.act(id,{type:'invite'})).json()).invite.code
  await b.send('join',{code:link,displayName:'小周'})
  const peer=(await b.read(id)).me
  assert.notEqual(peer,'jia')
  assert.equal((await b.act(id,{type:'invite'})).status,400)
  const added=await a.act(id,{type:'need',title:'答辩视频',kind:'image',query:'登录'})
  const task=(await added.json()).tasks[0]
  await a.act(id,{type:'add',requestId:task.id,item:{kind:'text',to:peer,title:'请提供截图',version:'V1',build:'',content:'登录截图'}})
  const request=(await b.read(id)).items[0]
  const delivery=await b.act(id,{type:'add',replyId:request.id,file:{mime:'image/png',data:'T0s='},item:{kind:'image',title:'图1',content:'',version:'V1',build:'',to:'jia'}})
  const delivered=(await delivery.json()).items.at(-1)
  assert.equal(await (await a.send('file/'+delivered.id,null,id)).text(),'OK')
  assert.equal((await a.read(id)).tasks[0].status,'ready')
  const decide=result=>a.act(id,{type:'review',result,id:task.id,item:delivered.id,reason:'可用',notify:result==='accepted'})
  await decide('received')
  assert.equal((await b.read(id)).feedback.length,0)
  await decide('accepted')
  assert.equal((await b.read(id)).feedback[0].reason,'可用')
  await a.login('out')
  assert.equal((await a.send('data',null,id)).status,401)
  await a.login('login')
  assert.equal((await a.read(id)).tasks[0].status,'accepted')
  await b.act(id,{type:'remove',id:delivered.id})
  assert.equal((await a.read(id)).tasks[0].status,'waiting')
  assert.equal((await a.send('file/'+delivered.id,null,id)).status,404)
})
test('邀请撤销、个人资料可见性、移除成员与示例隔离',async t=>{
  const {a,b,id}=await accounts(t)
  const invite=async ()=>(await (await a.act(id,{type:'invite'})).json()).invite.code
  const code=await invite()
  await a.act(id,{type:'invite',cancel:true})
  assert.equal((await b.send('join',{code,displayName:'小周'})).status,404)
  await a.act(id,{type:'add',item:{kind:'note',content:'仅自己可见',to:'private',version:'V1',build:'',title:'笔记'}})
  await b.send('join',{code:await invite(),displayName:'小周'})
  const peer=await b.read(id)
  assert.equal(peer.items.length,0)
  const note=(await a.read(id)).items[0]
  await a.act(id,{type:'visibility',id:note.id,to:peer.me})
  assert.equal((await b.read(id)).items.length,1)
  await a.act(id,{type:'kick',id:peer.me})
  assert.equal((await b.send('data',null,id)).status,404)
  assert.equal((await (await b.send('projects')).json()).length,0)
  assert.equal((await a.read('default')).demo,true)
  assert.equal((await a.read(id)).demo,false)
  assert.equal((await a.act(id,{type:'sample'})).status,400)
})

test('三账号的文件、进展与修订号按权限隔离，旁观者不会因私有操作被迫刷新',async t=>{
  const {a,b,id,connect}=await accounts(t)
  const c=await connect('小夏')
  for(const [peer,displayName] of [[b,'小周'],[c,'小夏']]){
    const {invite}=await (await a.act(id,{type:'invite'})).json()
    assert.equal((await peer.send('join',{code:invite.code,displayName})).status,200)
  }
  const peer=(await b.read(id)).me
  const initial=await c.read(id)
  const config=async user=>(await (await user.send('config')).json()).accountKey
  assert.notEqual(await config(b),await config(c))
  const task=(await (await a.act(id,{type:'need',kind:'image',query:'表单',title:'保密草稿'})).json()).tasks[0]
  const item={version:'V1',build:'',title:'表单截图',content:'第一版',kind:'image',to:'jia'}
  const upload=await b.act(id,{type:'add',item,file:{mime:'image/png',data:'T0s='}})
  const file=(await upload.json()).items[0]
  const path='file/'+file.id
  assert.equal((await a.send(path,null,id)).status,200)
  assert.equal((await c.send(path,null,id)).status,404)
  const before=await b.read(id)
  const review={type:'review',result:'accepted',id:task.id,item:file.id,reason:'内部验收记录'}
  assert.equal((await a.act(id,review)).status,200)
  assert.deepEqual(await b.read(id),before)
  assert.deepEqual(await c.read(id),initial)
  const changed=await c.send('data',{revision:initial.revision,action:{type:'profile',name:'小夏',role:'答辩'}},id)
  assert.equal(changed.status,200)
  assert.equal((await a.read(id)).tasks[0].status,'accepted')
  await a.act(id,{type:'publish',id:task.id,title:'答辩配图'})
  const published=await c.read(id)
  assert.equal(published.revision,(await changed.json()).revision,'只读进展不影响第三人的写入版本')
  assert.deepEqual(published.progress,[{owner:'jia',title:'答辩配图',status:'accepted'}])
  assert.doesNotMatch(JSON.stringify(published),/保密草稿|内部验收记录|表单|第一版/)
  assert.equal((await c.act(id,{type:'unpublish',id:task.id})).status,400)
  const other=(await (await a.send('projects',{name:'实验设计',displayName:'小杨'})).json()).id
  assert.equal((await a.send(path,null,other)).status,404)
  assert.equal((await b.send('data',null,other)).status,404)
  await b.act(id,{type:'visibility',id:file.id,to:'private'})
  assert.equal((await a.send(path,null,id)).status,404)
  assert.equal((await c.read(id)).progress[0].status,'waiting')
  await a.act(id,{type:'kick',id:peer})
  assert.equal((await b.send('data',null,id)).status,404)
  assert.equal((await b.send(path,null,id)).status,404)
  assert.equal((await b.send('data',{revision:before.revision,action:{type:'profile',name:'小周'}},id)).status,404)
})
