import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { start } from './host.mjs'

async function setup(t,demo=false) {
  const dir=await mkdtemp(path.join(tmpdir(),'coknow-test-'))
  t.after(()=>rm(dir,{force:true,recursive:true}))
  const connect=async()=>{
    const app=await start({dir,demo,port:0})
    t.after(()=>app.stop())
    const call=(id,route='/api/data',body,headers={})=>fetch(app.url+route,{
      method:body?'POST':'GET',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+(app.keys[id]||id),...headers},
      body:body?JSON.stringify(body):undefined
    })
    const read=async id=>(await call(id)).json()
    const act=async(id,action,revision)=>call(id,'/api/data',{revision:revision??(await read(id)).revision,action})
    return {...app,call,read,act,connect}
  }
  return connect()
}
const item={to:'ding',title:'要核对的条件',content:'只发给丁的说明',kind:'text',build:'',version:'V1'}
test('登录隔离、定向附件和撤回均作用于服务端，可见修订号不泄露其他人的活动',async t=>{
  const {call,read,act}=await setup(t)
  assert.equal((await call('visitor')).status,401)
  const before=await read('jia')
  assert.equal((await act('yi',{type:'add',item,file:{mime:'text/plain',data:'YWJj'}})).status,200)
  const shared=(await read('ding')).items[0]
  assert.deepEqual(await read('jia'),before)
  assert.equal(shared.content,'只发给丁的说明')
  assert.equal((await read('bing')).items.length,0)
  const file='/api/file/'+shared.id
  assert.equal((await call('jia',file)).status,404)
  assert.equal(await (await call('ding',file)).text(),'abc')
  assert.equal((await act('ding',{type:'remove',id:shared.id})).status,400)
  assert.equal((await act('yi',{type:'remove',id:shared.id})).status,200)
  assert.equal((await call('ding',file)).status,404)
  assert.equal((await act('ding',{type:'reset'})).status,400)
})
test('重启保留变更，过期写入必须显式重查',async t=>{
  const app=await setup(t)
  const first=await app.read('ding')
  assert.equal((await app.act('jia',{type:'project',changes:{version:'B'}})).status,200)
  assert.equal((await app.act('ding',{type:'add',item},first.revision)).status,409)
  await app.stop()
  const next=await app.connect()
  assert.equal((await next.read('ding')).project.version,'B')
  assert.deepEqual(app.keys,next.keys)
})
test('演示可以切换角色，静态资源只从清单读取，禁止伪造附件路径和未授权的模型请求',async t=>{
  const {call,act}=await setup(t,true)
  assert.equal((await call('ding','/api/config')).status,200)
  assert.equal((await call('ding','/.local/team.json')).status,404)
  assert.equal((await call('ding','/api/suggest',{content:'未授权'})).status,403)
  assert.equal((await call('ding','/api/data',null,{'X-Demo-User':'bing'}).then(r=>r.json())).me,'bing')
  const r=await act('ding',{type:'add',item:{...item,to:'all'},attachment:{id:'root'}})
  assert.equal(r.status,400)
})
test('同步覆盖限本人在原范围内更新的文字，脚本需求随后改变',async t=>{
  const {read,act}=await setup(t)
  await act('yi',{type:'add',item:{...item,kind:'script',to:'all'}})
  const id=(await read('ding')).items[0].id
  const patch={type:'sync',id,content:'报告需要支付页面截图。'}
  assert.equal((await act('ding',patch)).status,400)
  assert.equal((await act('yi',patch)).status,200)
  assert.equal((await read('yi')).tasks.length,1)
  assert.equal((await read('ding')).items.length,1)
})
