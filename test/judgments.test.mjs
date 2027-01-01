import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,apply,view} from '../src/flow.mjs'
import {nextStep,testSummary,checkSummary} from '../public/evidence.js'

const read=s=>view(s,'ding')
const add=(s,content,meta={})=>apply(s,meta.kind==='script'?'ding':'bing',{type:'add',
  item:{to:'all',version:'V2',build:'208',title:'补充资料',kind:'test',content,...meta}})
const script=(s,content,meta={})=>add(s,content,{kind:'script',...meta})
const setup=()=>apply(fresh(true),'ding',{type:'edit',id:'script',content:'开场已定，可单独录制。'})

test('开场自己缺素材或同一稿件无法确定是哪段录屏时不建议先录',()=>{
  for(const content of ['开场需要登录录屏。','片头需要登录截图。第二段需要登录录屏。','甲片需要登录录屏。乙片需要审批录屏。']){
    assert.equal(read(script(setup(),'开场已定。'+content)).canStart,false,content)
  }
})
test('自建项目接受前端的可见记录，旧版固定角色只认后端和负责人提供的记录',()=>{
  const item={title:'前端核对',kind:'test',version:'V2',build:'208',content:'1 → 0 → 0'}
  const addFront=(to,custom=true)=>apply({...setup(),custom},'yi',{type:'add',item:{...item,to}})
  assert.equal(read(addFront('jia')).testResult,'consistent')
  assert.equal(read(addFront('all')).checks.disputed,true)
  assert.equal(read(addFront('all',false)).testResult,'consistent')
})

test('开场建议只对应同一份稿件的具体录屏用途，不能跨稿、跨包或借给手填需求',()=>{
  const blocked=script(setup(),'开场已定，一镜到底。结尾需要报到录屏。')
  assert.equal(read(blocked).canStart,false)
  const manual=apply(setup(),'ding',{type:'need',title:'视频',query:'全流程',kind:'video'})
  assert.equal(read(manual).canStart,false)
  const ready='开场已定，可单独录制。视频第二段需要获批录屏。'
  for(const meta of [{version:'V1'},{build:'207'},{build:''}]){
    assert.equal(read(script(setup(),ready,meta)).canStart,false)
  }
  for(const content of ['开场已定吗？','开场已定，但不允许分段。','开场已定，不能单独录。']){
    assert.equal(read(script(setup(),content+'视频第二段需要获批录屏。')).canStart,false)
  }
  const v=read(script(blocked,ready))
  assert.equal(v.canStart,true)
  assert.equal(v.startTaskId,v.tasks[1].id)
  assert.equal(nextStep(v).task.id,v.startTaskId)
  assert.equal(read(apply(fresh(true),'ding',{type:'sample'})).canStart,false)
  assert.equal(read(apply(fresh(true),'jia',{type:'project',changes:{build:'209'}})).canStart,false)
})
test('同包矛盾不会被最后一份相符或无关记录掩盖，不纳入旧包、不可见或无效序列',()=>{
  let s=add(setup(),'1 -> 0 -> 0')
  s=add(s,'1 → 1 → 0')
  s=add(s,'这是一条无关备注')
  const v=read(s)
  assert.equal(v.testResult,'conflict')
  assert.equal(v.checks.disputed,true)
  assert.match(testSummary(v),/待核实/)
  assert.match(checkSummary(v).comparison,/待核实/)
  assert.deepEqual(v.checks.traces.map(e=>e.id),s.items.filter(i=>i.kind==='test').slice(0,3).map(i=>i.id))
  assert.equal(v.conflicts.find(c=>c.kind==='test').line,'1 -> 0 -> 0')
  s=apply(s,'bing',{type:'remove',id:v.checks.traces[1].id})
  for(const meta of [{build:'209'},{to:'jia'},{version:'V1'}])s=add(s,'1 → 0 → 0',meta)
  const edited=read(s)
  assert.equal(edited.checks.disputed,false)
  assert.equal(edited.testResult,'consistent')
  assert.equal(edited.checks.traces.length,2)
})
test('一份记录中存在相反序列也要核实，缺少规则时不能得出一致结论',()=>{
  const s=add(setup(),'1 → 0 → 0\n1 → 1 → 0')
  const v=read(apply(s,'jia',{type:'project',changes:{rule:''}}))
  assert.equal(v.testResult,'unknown')
  assert.equal(v.checks.disputed,true)
  assert.match(testSummary(v),/待核实/)
  assert.equal(nextStep(v).kind,'disputed')
})
