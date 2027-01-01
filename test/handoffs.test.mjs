import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,view,workspace} from '../src/flow.mjs'
import {nextStep} from '../public/evidence.js'

test('已发补交后私人确认不代表队友收到取消，明确通知后才可结束提醒',()=>{
  const {ask,add,read,update}=example()
  const req=ask()
  const item=add('peer','jia','原材料',{replyId:req.id}).id
  const id=read().tasks[0].id
  const review=(result,reason,notify=false)=>update({type:'review',item,id,result,reason,notify})
  review('received','个人记事')
  assert.equal(nextStep(read()).kind,'review')
  review('rejected','请再提供结果',true)
  review('accepted','私人确认')
  assert.equal(read().tasks[0].status,'accepted')
  assert.equal(nextStep(read()).kind,'outstanding')
  assert.equal(nextStep(read('peer')).req.delivery,'more')
  assert.doesNotMatch(JSON.stringify(read('peer')),/私人确认|个人记事/)
  review('accepted','无需再补',true)
  assert.equal(nextStep(read()).kind,'team')
  assert.equal(read('peer').items.find(i=>i.id===req.id).delivery,'delivered')
  assert.doesNotMatch(JSON.stringify(read('other')),/无需再补|私人确认|请再提供结果/)
})

function example(){
  let s=workspace('交接检查')
  s.members.push({id:'peer',name:'小周'},{id:'other',name:'小何'})
  const add=(who,to,content,extra={},fields={})=>{
    s=apply(s,who,{type:'add',item:{title:'资料',version:'V1',build:'',kind:'text',to,content,...fields},...extra})
    return s.items.at(-1)
  }
  const update=action=>{s=apply(s,'jia',action)}
  const read=(id='jia')=>view(s,id)
  function ask(){
    update({type:'need',kind:'text',title:'答辩',query:'接口'})
    return add('jia','peer','请给接口说明',{requestId:s.needs[0].id})
  }
  return {add,update,read,ask}
}
test('请求不匹配自身，明确回复优先于同名资料，撤回请求保留交付',()=>{
  const {add,update,read,ask}=example()
  const req=ask()
  assert.equal(read().tasks[0].status,'waiting')
  const delivery=add('peer','jia','回复正文',{replyId:req.id})
  add('other','all','接口简介')
  const task=read().tasks[0]
  assert.equal(task.candidate.id,delivery.id)
  assert.equal(task.evidence.by,'reply')
  update({type:'need',kind:'text',title:'另一用途',query:'回复正文'})
  assert.equal(read().tasks[1].status,'waiting')
  assert.throws(()=>add('jia','peer','再发一次',{requestId:task.id}),/已经发给/)
  assert.throws(()=>add('jia','other','换人',{requestId:task.id}),/撤回/)
  update({type:'remove',id:req.id})
  assert.equal(read().items.some(i=>i.id===delivery.id),true)
  assert.throws(()=>add('peer','jia','迟到的回复',{replyId:req.id}),/失效/)
})
test('同一请求补交后不会沿用旧验收，撤销新判断不会恢复为已完成',()=>{
  const {ask,add,read,update}=example()
  const req=ask(),extra={replyId:req.id}
  const initial=add('peer','jia','初稿',extra)
  const id=read().tasks[0].id
  update({type:'publish',id,title:'交付记录'})
  update({type:'review',id,item:initial.id,result:'accepted'})
  assert.equal(read('other').progress[0].status,'accepted')
  assert.equal(read().tasks[0].status,'accepted')
  const next=add('peer','jia','改稿',extra)
  assert.equal(read().tasks[0].candidate.id,next.id)
  assert.deepEqual(read('other').progress,[{owner:'jia',title:'交付记录',status:'review'}])
  assert.equal(read().tasks[0].status,'recheck')
  update({type:'review',id,item:next.id,result:'accepted',notify:true})
  assert.equal(read('peer').feedback.length,1)
  update({type:'undo-review',id,item:next.id,at:read().tasks[0].previous.at})
  assert.equal(read().tasks[0].status,'recheck')
  assert.equal(read('peer').feedback.length,0)
})
test('不通过自动需求编号、回复或验收记录泄露私有讲解稿原句',()=>{
  const {add,read,update}=example()
  const secret='内部核算数字'
  const script=add('jia','private','报告需要'+secret+'文档。',{}, {kind:'script'})
  const task=read().tasks[0]
  assert.ok(task.sourceLine.includes(secret))
  assert.ok(!task.id.includes(secret))
  const req=add('jia','peer','请提供公开摘要',{requestId:task.id})
  assert.deepEqual(read('peer').items[0].request,{kind:'text',open:true})
  const reply=add('peer','jia','公开摘要',{replyId:req.id})
  update({type:'review',item:reply.id,id:task.id,result:'rejected',reason:'私人意见',notify:false})
  assert.doesNotMatch(JSON.stringify(read('peer')),/内部核算数字|私人意见/)
  assert.equal(read('other').items.length,0)
  update({type:'edit',id:script.id,content:'已经完成'})
  assert.equal(read('peer').items.some(i=>i.id===req.id),false)
  assert.throws(()=>add('peer','jia','更新',{replyId:req.id}),/失效/)
})
test('只允许指定成员按匹配版本交付，需求取消和程序包变化后旧请求不可用',()=>{
  const {ask,add,read,update}=example()
  const req=ask(),extra={replyId:req.id}
  assert.throws(()=>add('other','jia','无关',extra),/失效/)
  assert.throws(()=>add('peer','other','转交',extra),/原请求人/)
  assert.throws(()=>add('peer','jia','过期',extra,{version:'V0'}),/版本/)
  assert.throws(()=>add('peer','jia','旧包',extra,{build:'123'}),/版本/)
  update({type:'project',changes:{build:'456'}})
  assert.equal(read('peer').items[0].request.open,false)
  assert.throws(()=>add('peer','jia','旧请求',extra),/失效/)
  update({type:'project',changes:{build:''}})
  update({type:'cancel',id:read().tasks[0].id})
  assert.equal(read('peer').items.some(i=>i.id===req.id),false)
  assert.throws(()=>add('peer','jia','迟交',extra),/失效/)
})
