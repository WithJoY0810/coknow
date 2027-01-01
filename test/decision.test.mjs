import test from 'node:test'
import assert from 'node:assert/strict'
import {workspace,apply,view} from '../src/flow.mjs'
import * as ui from '../public/evidence.js'
const rule='文件上限为 20 MB'
const question='只剩 1 个名额，甲提交还没审核，余量是多少？'
function team(existing=rule){
  const s=workspace('报名', '', existing)
  s.members.push({id:'web',name:'前端',role:'页面'},{id:'observer',name:'材料',role:'答辩'})
  return s
}
const configure=(s,changes)=>apply(s,'jia',{type:'project',changes})
const ask=s=>configure(s,{question,questionKind:'timing'})
const answer=(s,id,answer)=>apply(s,id,{type:'answer',answer})
const votes=s=>answer(answer(answer(s,'jia','1 个'),'web','0 个'),'observer','不确定')

test('例题和文件上限共存，最后一人回答前无其他答案，明确占位规则后服务端关闭',()=>{
  let s=ask(team())
  assert.equal(view(s,'web').ballot?.canAnswer,true)
  s=answer(s,'web','0 个')
  assert.deepEqual(view(s,'jia').answers,{})
  assert.equal(view(s,'web').ballot.canAnswer,false)
  s=answer(s,'jia','1 个')
  assert.deepEqual(view(s,'jia').answers,{jia:'1 个'})
  assert.throws(()=>apply(s,'jia',{type:'decide',timing:'approval'}))
  s=answer(s,'observer','不确定')
  assert.equal(view(s,'jia').ballot.complete,true)
  assert.equal(view(s,'web').answers.jia,'1 个')
  assert.throws(()=>apply(s,'web',{type:'decide',timing:'approval'}))
  s=apply(s,'jia',{type:'decide',timing:'approval'})
  assert.equal(s.project.rule,rule+'\n审核通过才占位。')
  assert.deepEqual(s.answers,{})
  assert.equal(view(s,'jia').ballot,null)
  assert.throws(()=>answer(s,'web','再次作答'))
})
test('手写问题不被词语误判为例题，已明确占位时拒答，旧项目空规则仍可作答',()=>{
  const manual=configure(team(),{question:'名额图片上限为多少？'})
  assert.throws(()=>answer(manual,'jia','20 MB'))
  const old=configure(team(''),{question:'是否需要附件？'})
  assert.equal(view(old,'web').ballot?.canAnswer,true)
  assert.equal(answer(old,'web','需要').answers.web,'需要')
  assert.throws(()=>answer(ask(team('提交即占位')),'web','1'))
  assert.throws(()=>answer(ask(team('提交即占位。审核通过才占位。')),'web','1'))
  const changed=configure(ask(team()),{question:'名额图片的格式？'})
  assert.throws(()=>answer(changed,'jia','PNG'))
  const saved=configure(votes(ask(team())),{rule:rule+'\n提交即占位'})
  assert.throws(()=>answer(saved,'web','0'))
})
test('定案保留其他规则，超长或无效决定不会丢掉答案',()=>{
  const s=ask(team('字'.repeat(298)))
  assert.equal(view(s,'jia').ballot?.canAnswer,true)
  const done=votes(s)
  for(const timing of ['approval','typo'])assert.throws(()=>apply(done,'jia',{type:'decide',timing}))
  assert.equal(view(done,'jia').ballot.complete,true)
  assert.equal(apply(votes(ask(team())),'jia',{type:'decide',timing:'submit'}).project.rule,rule+'\n提交即占位。')
})
test('首页按成员区分待答、等待、负责人定案与空项目分工',()=>{
  assert.equal(typeof ui.nextStep,'function')
  const step=(s,who='jia')=>ui.nextStep(view(s,who)).kind
  let s=ask(team())
  assert.equal(step(s),'answer')
  s=answer(s,'web','0')
  assert.equal(step(s,'web'),'waitingAnswers')
  assert.equal(step(s),'answer')
  s=answer(answer(s,'jia','1'),'observer','不知道')
  assert.equal(step(s),'decide')
  assert.equal(step(s,'web'),'waitingDecision')
  assert.equal(step(team()),'team')
  assert.equal(step(workspace('单人')),'start')
})
test('作答等待期间仍能处理定向请求，角色越权和重复提交被拒绝',()=>{
  const s=answer(ask(team()),'web','0')
  assert.throws(()=>answer(s,'web','1'))
  assert.throws(()=>apply(s,'web',{type:'project',changes:{rule:'提交即占位'}}))
  const own=apply(s,'jia',{type:'need',title:'讲稿',kind:'text',query:'帮助'})
  const req=apply(own,'jia',{type:'add',requestId:own.needs[0].id,item:{
    content:'请给出材料',kind:'text',title:'请求',to:'web',version:'V1',build:''}})
  assert.equal(ui.nextStep(view(req,'web')).kind,'reply')
  assert.equal(ui.nextStep(view(req,'jia')).kind,'answer')
  assert.deepEqual(view(req,'observer').answers,{})
})
test('首页保留作者改稿、定向交付、补交、验收与公开缺项的入口',()=>{
  const s=team('审核通过才占位')
  const v=view(s,'web')
  v.items=[{id:'d',kind:'script',owner:'web'}]
  v.progress=[{owner:'jia',title:'导出素材',status:'waiting'}]
  assert.equal(ui.nextStep(v).gap.title,'导出素材')
  v.tasks=[{id:'need',status:'received',candidate:{id:'reply'}}]
  assert.equal(ui.nextStep(v).kind,'review')
  const req={id:'incoming',request:{open:true},to:'web',delivery:'open'}
  v.items.push(req)
  assert.equal(ui.nextStep(v).kind,'reply')
  req.delivery='more'
  assert.equal(ui.nextStep(v).req,req)
  v.conflicts=[{kind:'script',item:v.items[0]}]
  assert.equal(ui.nextStep(v).kind,'conflict')
})
