import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,view,workspace,fresh} from '../src/flow.mjs'
import {checkSummary,proposedEdit} from '../public/evidence.js'

function team(rule=''){
  const s=workspace('校园活动报名','答辩',rule)
  s.members.push(...['web','api','other'].map(id=>({id,name:id,role:'成员'})))
  s.project.build='208'
  return s
}
function add(s,owner,content,override={}){
  return apply(s,owner,{type:'add',item:{kind:'text',title:'报名说明',to:'all',
    version:'V1',build:'208',content,...override}})
}
const snap=(s,id='jia')=>view(s,id)

test('同版本同包的定向文字遇到正式规则时，只有提供者和接收人看到差异，撤权后消失',()=>{
  let s=team('文件上限：20MB')
  s=add(s,'web','文件上限：10MB',{to:'api'})
  for(const id of ['web','api']){
    const v=snap(s,id)
    assert.equal(v.conflicts[0].line,'文件上限：10MB')
    assert.equal(v.conflicts[0].expected,'文件上限：20MB')
    assert.equal(checkSummary(v).compared,1)
    assert.equal(proposedEdit(v.items[0].content,v.conflicts[0]),null)
  }
  for(const id of ['jia','other'])assert.doesNotMatch(JSON.stringify(snap(s,id)),/10MB/)
  s=apply(s,'web',{type:'visibility',id:s.items[0].id,to:'private'})
  assert.doesNotMatch(JSON.stringify(snap(s,'api')),/10MB/)
  assert.equal(snap(s,'api').checks.compared,0)
})

test('已共享的讲解稿由原作者修改，负责人可核对，未涉及的成员不收到全员差异',()=>{
  let s=add(team('审核通过才占位'),'web','第二段旁白：提交即占位。',{kind:'script'})
  assert.equal(snap(s,'web').conflicts.length,1)
  assert.equal(snap(s).conflicts[0].item.owner,'web')
  assert.equal(snap(s,'other').conflicts.length,0)
  assert.throws(()=>apply(s,'jia',{type:'edit',id:s.items[0].id,content:'覆盖他人讲解稿'}))
  s=apply(s,'web',{type:'edit',id:s.items[0].id,content:'提交成功'})
  assert.equal(snap(s).conflicts.length,0)
})

test('两人对占位时机说法相反，按可见依据核对。定规则后转为具体原文差异',()=>{
  let s=add(team('地点：北楼'),'web','提交即占位',{to:'jia'})
  s=add(s,'api','审核通过才占位',{to:'jia'})
  const v=snap(s)
  assert.deepEqual([v.discussion.submit.line,v.discussion.approval.line],['提交即占位','审核通过才占位'])
  assert.equal(v.conflicts.length,0)
  assert.equal(v.project.question,'')
  assert.equal(v.project.rule,'地点：北楼')
  assert.equal(snap(s,'web').discussion,null)
  assert.equal(snap(s,'api').discussion,null)
  assert.equal(snap(s,'other').discussion,null)
  const decided=apply(s,'jia',{type:'project',changes:{rule:'审核通过才占位'}})
  assert.equal(snap(decided).discussion,null)
  assert.equal(snap(decided).conflicts[0].line,'提交即占位')
  const removed=apply(s,'api',{type:'remove',id:s.items[1].id})
  assert.doesNotMatch(JSON.stringify(snap(removed)),/审核通过才占位/)
})

test('不以摘录、假设、旧资料、同一作者或无关字段拼出一场分歧',()=>{
  const base=add(team(),'web','审核通过才占位')
  for(const extra of [{kind:'note'},{build:'207'},{build:''},{version:'V0'},{to:'private'}]){
    assert.equal(snap(add(base,'api','提交即占位',extra)).discussion,null)
  }
  for(const line of ['提交成功','旧版提交即占位','建议提交即占位','提交即占位吗？','暂定提交即占位','提交即占位。审核通过才占位。','按下申请键便锁住一个席位']){
    assert.equal(snap(add(base,'api',line)).discussion,null,line)
  }
  assert.equal(snap(add(base,'web','提交即占位')).discussion,null)
  for(const content of ['文件上限：旧版10MB','文件上限：10MB？','文件上限：建议10MB','文件上限：10MB\n文件上限：30MB']){
    assert.equal(snap(add(team('文件上限：20MB'),'api',content)).conflicts.length,0)
  }
  assert.equal(snap(add(team('文件上限：20MB'),'web','文件上限：10MB',{kind:'note'})).conflicts.length,0)
})

test('只改独立的封面字段保留报名验收。占位规则变化保留原判断并提示复查',()=>{
  let s=fresh(true)
  const t=view(s,'ding').tasks[0]
  s=apply(s,'ding',{type:'review',id:t.id,item:t.candidate.id,result:'accepted'})
  s=apply(s,'jia',{type:'project',changes:{rule:s.project.rule+'\n封面底色：白色'}})
  assert.equal(view(s,'ding').tasks[0].status,'accepted')
  s=apply(s,'jia',{type:'project',changes:{rule:'提交即占位。\n封面底色：白色'}})
  const t2=view(s,'ding').tasks[0]
  assert.equal(t2.status,'recheck')
  assert.equal(t2.previous.result,'accepted')
})
