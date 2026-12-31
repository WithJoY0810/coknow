import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,fresh,view,workspace} from '../src/flow.mjs'
import {checkSummary,matchSummary,testSummary,proposedEdit} from '../public/evidence.js'
import {excerptChoice} from '../public/files.js'

function add(s,kind,title,content,who='jia',to='private'){
  return apply(s,who,{type:'add',item:{kind,title,content,to,version:s.project.version,build:s.project.build}})
}

test('只给真实候选展示实际命中位置，部分词语不冒充完整关键词',()=>{
  let s=workspace('课程演示')
  s=add(s,'script','第 2 节','答辩需要性能测试文档。')
  assert.equal(view(s,'jia').tasks[0].evidence,null)
  s=add(s,'text','测量结果','性能曲线')
  const partial=view(s,'jia').tasks[0]
  assert.deepEqual(partial.evidence,{by:'term',word:'性能',in:'content'})
  assert.match(matchSummary(partial),/部分匹配/)
  s=add(s,'text','性能测试汇总','数据齐备')
  assert.deepEqual(view(s,'jia').tasks[0].evidence,{by:'phrase',word:'性能测试',in:'title'})
  assert.equal(checkSummary(view(s,'jia')).derived,1)
})

test('无可比项时不报核对成功。一次展示多处明确字段差异，修改限定为完整原句',()=>{
  let s=workspace('软件大赛','','日期：周五\n地点：北楼\n暂定：可能')
  s=add(s,'script','提纲','日期：暂定周六')
  assert.equal(checkSummary(view(s,'jia')).compared,0)
  s=add(s,'script','讲稿','出发日期：周六\n日期：周六\n地点：南楼')
  const snapshot=view(s,'jia')
  assert.equal(snapshot.checks.compared,2)
  assert.deepEqual(snapshot.conflicts.map(c=>c.field),['日期','地点'])
  const c=snapshot.conflicts[0],text=c.item.content
  const edit=proposedEdit(text,c)
  assert.equal(text.slice(0,edit.at)+edit.value+text.slice(edit.end),'出发日期：周六\n日期：周五\n地点：南楼')
  assert.equal(proposedEdit('出发日期：周六',c),null)
  assert.equal(proposedEdit('日期：周六\n日期：周六',c),null)
})

test('实测记录只采用同程序包可见证据，不把整段多行规则粘进旁白',()=>{
  let s=fresh(true)
  s=apply(s,'jia',{type:'project',changes:{rule:'提交只代表申请，审核通过才占位。\n截止时间：周五'}})
  const v=view(s,'ding')
  assert.equal(v.checks.testId,'test')
  assert.match(testSummary(v),/获批后才扣减/)
  const replacement=proposedEdit(v.conflicts[0].item.content,v.conflicts[0])
  assert.equal(replacement.value,'第二段旁白：提交只代表申请，审核通过才占位')
  s=apply(s,'jia',{type:'project',changes:{build:'226'}})
  const changed=view(s,'ding')
  assert.equal(changed.checks.testId,null)
  assert.equal(changed.checks.trace,'')
  assert.equal(changed.testResult,'unknown')
})

test('撤销判断限最近一笔、本人和当前候选，同时撤下这笔共享反馈',()=>{
  let s=fresh(true)
  const t=view(s,'ding').tasks[0]
  const action={type:'review',id:t.id,item:t.candidate.id}
  s=apply(s,'ding',{...action,result:'received'})
  s=apply(s,'ding',{...action,result:'accepted',reason:'可用',notify:true})
  const undo={type:'undo-review',id:t.id,item:t.candidate.id,at:s.reviews.at(-1).at}
  assert.throws(()=>apply(s,'yi',undo))
  assert.throws(()=>apply(s,'ding',{...undo,at:0}))
  assert.equal(view(s,'yi').feedback.length,1)
  s=apply(s,'ding',undo)
  assert.equal(view(s,'ding').tasks[0].status,'received')
  assert.equal(view(s,'yi').feedback.length,0)
})

test('浏览器摘录说明命中与回退原因，不把截断隐藏起来',()=>{
  assert.deepEqual(excerptChoice('私人内容。决定用 V2。最后一条'),{keyword:'决定',content:'决定用 V2',truncated:false})
  assert.equal(excerptChoice('甲。乙').content,'乙')
  assert.equal(excerptChoice('甲。乙').keyword,'')
  assert.equal(excerptChoice('接口'+'字'.repeat(510)).truncated,true)
})
