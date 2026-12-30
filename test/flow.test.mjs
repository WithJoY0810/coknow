import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, apply, view, match, extract, position } from '../src/flow.mjs'

const read = (s, member='ding') => view(s, member)
const run = (s, user, type, data={}) => apply(s, user, {type, ...data})
const movie = (s) => read(s).tasks.find(t => t.kind === 'video')
const slide = (s) => read(s).tasks.find(t => t.kind === 'image')
const add = (s, user, overrides={}) => run(s, user, 'add', {item:{
  title:'报名提交到获批的连续录屏', content:'待审核和审核通过画面', kind:'video',
  version:'V2',build:'208',to:'all', ...overrides}})
const review = (s, t, result='accepted', user='ding') =>
  run(s,user,'review',{id:t.id,item:t.candidate.id,result, reason:'试用反馈'})

test('脚本主动识别两个不同用途，截图只匹配 PPT，给出有条件的先录建议', () => {
  const s=fresh(true)
  const v=read(s)
  assert.equal(v.tasks.length,2)
  assert.ok(slide(s).candidate)
  assert.equal(movie(s).candidate,undefined)
  assert.ok(v.canStart)
  assert.equal(v.conflicts[0].kind, 'script')
  assert.equal(v.testResult,'consistent')
  assert.ok(!read(s,'yi').conflicts.length)
  assert.equal(read(run(s,'jia','project',{changes:{split:false}})).canStart,false)
})
test('另一个小组的需求也能从日常文字中提取，拒绝同类无关资料',()=>{
  const result=extract('报告第三节需要性能测试截图。片头需要注册演示录屏。')
  assert.deepEqual(result.map(n=>n.kind),['image','video'])
  assert.equal(extract('没有新的需求。').length,0)
  const target={...result[0],version:'r3',build:'3'}
  const item={kind:'image',version:'r3',build:'3',title:'性能测试结果',content:''}
  assert.equal(match(target,item),true)
  assert.equal(match(target,{...item,title:'用户头像'}),false)
  assert.equal(match(target,{...item,version:'r2'}),false)
  assert.equal(match(target,{...item,build:''}),false)
})
test('旧包、旧版和非相关录屏不抵消缺项，先有成果也能匹配',()=>{
  let s=fresh(true)
  for (const item of [{version:'V1'},{build:'205'},{title:'个人主页',content:'头像'}]) {
    s=add(s,'yi',item)
    assert.equal(movie(s).candidate,undefined)
  }
  s=add(s,'yi')
  assert.ok(movie(s).candidate)
  s=run(s,'bing','need',{title:'测试报告',query:'报名',kind:'video'})
  assert.ok(read(s,'bing').tasks[0].candidate)
})
test('收到不算可用，按人和用途分别结束，其他人不能越权',()=>{
  let s=add(fresh(true),'yi')
  assert.throws(()=>review(s,movie(s),'accepted','yi'),/接收/)
  s=review(s,movie(s),'received')
  assert.equal(movie(s).status,'received')
  s=review(s,movie(s))
  assert.equal(movie(s).status,'accepted')
  assert.equal(slide(s).status,'ready')
  assert.equal(read(s).conflicts.length,1)
})
test('确认后相关条件变化才复核，复核前不自动要求重做',()=>{
  let s=add(fresh(true),'yi')
  s=review(s,movie(s))
  s=run(s,'jia','project',{changes:{name:'封面更新'}})
  assert.equal(movie(s).status,'accepted')
  s=run(s,'jia','project',{changes:{rule:'提交即占位'}})
  assert.equal(movie(s).status,'recheck')
  assert.ok(movie(s).previous)
  s=review(s,movie(s),'rejected')
  assert.equal(movie(s).status,'rejected')
  s=add(s,'yi',{title:'报名提交到获批的连续录屏新版'})
  assert.equal(movie(s).status,'ready')
})
test('文字修正不会替代对实际程序的验证，不能将未知写成错误',()=>{
  let s=fresh(true)
  const n=read(s).conflicts[0]
  s=run(s,'ding','edit',{id:n.item.id,content:n.item.content.replace('提交即占位','提交成功')})
  assert.equal(read(s).conflicts.length,0)
  assert.equal(position('提交成功'),null)
  assert.equal(position('提交不占位，审核通过才占位'),'approval')
  assert.equal(position('是否提交即占位？'),null)
  s=add(s,'bing',{kind:'test',title:'测试',content:'1 → 0 → 0'})
  assert.equal(read(s).testResult,'conflict')
  assert.equal(read(s).conflicts[0].kind,'test')
  s=run(s,'jia','project',{changes:{build:'209'}})
  assert.equal(read(s).testResult,'unknown')
  assert.equal(slide(s).candidate,undefined)
})
test('定向分享在双方以外不可见，撤回后不能从需求、候选及提醒中推断内容',()=>{
  let s=add(fresh(true),'yi',{to:'ding',content:'私人细节-751'})
  assert.ok(movie(s).candidate)
  assert.equal(JSON.stringify(read(s,'jia')).includes('私人细节-751'),false)
  const id=movie(s).candidate.id
  assert.throws(()=>run(s,'jia','remove',{id}),/本人/)
  s=review(s,movie(s))
  s=run(s,'yi','remove',{id})
  assert.equal(JSON.stringify(read(s)).includes('私人细节-751'),false)
  assert.equal(movie(s).status,'waiting')
})
test('规则未定时分别回答，不能偷看或自动作决定',()=>{
  let s=run(fresh(true),'jia','project',{changes:{rule:''}})
  s=run(s,'jia','answer',{answer:'1'})
  assert.deepEqual(read(s,'bing').answers,{})
  assert.throws(()=>run(s,'ding','answer',{answer:'0'}))
  s=run(s,'bing','answer',{answer:'0'})
  assert.deepEqual(read(s,'jia').answers,{jia:'1',bing:'0'})
  assert.equal(read(s).project.rule,'')
  assert.throws(()=>run(s,'ding','project',{changes:{rule:'提交即占位'}}),/负责人/)
})
test('真实小组从空项目起步，一项材料能撤回，个人建议不修改正式规则',()=>{
  let s=fresh(false)
  assert.equal(read(s).items.length,0)
  assert.equal(read(s).tasks.length,0)
  s=add(s,'ding',{kind:'note',to:'bing',purpose:'核实接口',content:'改为 pending'})
  assert.equal(read(s,'bing').items.at(-1).purpose,'核实接口')
  assert.equal(read(s,'jia').items.length,0)
  assert.equal(read(s).project.rule,'')
})

test('仅基于可见测试计划提前建议留录屏，无关版本及已交接后停止',()=>{
  const plan={kind:'text',title:'准备工作',content:'下午会完整跑一遍审批流程'}
  let s=add(fresh(true),'bing',{...plan,version:'V3'})
  assert.equal(read(s).opportunity,undefined)
  s=add(s,'bing',{...plan,to:'jia'})
  assert.equal(read(s).opportunity,undefined)
  s=add(s,'bing',plan)
  assert.equal(read(s).opportunity?.owner,'bing')
  s=add(s,'yi')
  assert.equal(read(s).opportunity,undefined)
})
test('个人核对备注默认保密。主动反馈限于分享双方，不能把私人需求明细发出去',()=>{
  let s=review(fresh(true),slide(fresh(true)))
  assert.ok(!JSON.stringify(read(s,'yi')).includes('试用反馈'))
  const t=slide(s)
  s=run(s,'ding','review',{id:t.id,item:t.candidate.id,result:'accepted',reason:'可以继续制作',notify:true})
  assert.equal(read(s,'yi').feedback.length,1)
  assert.equal(read(s,'bing').feedback.length,0)
  assert.ok(!JSON.stringify(read(s,'yi').feedback).includes('答辩 PPT'))
})
test('真实小组不允许凭空模拟录屏，旧讲解稿不会触发新版本需求',()=>{
  assert.throws(()=>run(fresh(false),'ding','sample'))
  assert.equal(read(run(fresh(true),'jia','project',{changes:{version:'V3'}})).tasks.length,0)
})
