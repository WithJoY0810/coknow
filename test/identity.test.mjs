import test from 'node:test'
import assert from 'node:assert/strict'
import {workspace,view,apply} from '../src/flow.mjs'

const source='附录需要性能测试报告。'
function completed(content=source,to='private'){
  let s=workspace('答辩')
  s.members.push({id:'peer',name:'乙'},{id:'observer',name:'丙'})
  const add=(who,to,kind,content,link={})=>{
    s=apply(s,who,{type:'add',item:{kind,content,to,title:'资料',version:'V1',build:''},...link})
    return s.items.at(-1).id
  }
  const id=add('jia',to,'script',content)
  const task=view(s,'jia').tasks[0]
  const request=add('jia','peer','text','请提交材料',{requestId:task.id})
  const reply=add('peer','jia','text','测试结论',{replyId:request})
  s=apply(s,'jia',{type:'review',id:task.id,item:reply,result:'accepted',reason:'私人备注'})
  s=apply(s,'jia',{type:'publish',id:task.id,title:'材料验收'})
  return {s,id,task,request,reply}
}
function retained(s,{task,request,reply},line){
  const me=view(s,'jia')
  const current=me.tasks.find(n=>n.id===task.id)
  assert.equal(current?.status,'accepted')
  assert.equal(current.sourceLine,line)
  assert.equal(current.candidate.id,reply)
  assert.equal(current.previous.reason,'私人备注')
  assert.equal(me.items.find(i=>i.id===request)?.delivery,'delivered')
  assert.equal(view(s,'peer').items.find(i=>i.id===request)?.delivery,'delivered')
  assert.deepEqual(view(s,'observer').progress,[{owner:'jia',title:'材料验收',status:'accepted'}])
  assert.doesNotMatch(JSON.stringify(view(s,'observer')),/私人备注|测试结论|请提交材料/)
  assert.doesNotMatch(JSON.stringify(view(s,'peer')),/私人备注/)
}
test('只替换需求动词和调整句序，保留原请求、私密验收、回复与公开状态',()=>{
  const data=completed(source+'正文还缺图例截图。')
  const changed=apply(data.s,'jia',{type:'edit',id:data.id,content:'正文还缺图例截图。附录需用性能测试报告。'})
  retained(changed,data,'附录需用性能测试报告')
  assert.doesNotMatch(data.task.id,/附录|性能测试/)
  for(const who of ['observer','peer'])assert.doesNotMatch(JSON.stringify(view(changed,who)),/附录|性能测试/)
})
test('共享目录只更新封面说明时，保留原验收和备注',()=>{
  const data=completed(source,'all')
  const changed=apply(data.s,'jia',{type:'sync',id:data.id,content:'封面底色：蓝色。'+source})
  retained(changed,data,'附录需要性能测试报告')
})
test('同属文字资料，报告改成文本也需重新验收',()=>{
  const data=completed()
  const s=apply(data.s,'jia',{type:'edit',id:data.id,content:'附录需要性能测试文本。'})
  assert.equal(view(s,'jia').tasks[0].status,'waiting')
  assert.deepEqual(view(s,'observer').progress,[])
})
test('出现两条无法唯一对应的需求时，不把原来的已确认状态分给其中任何一条',()=>{
  for(const content of [source+source,source+'附录需用性能测试报告。']){
    const data=completed()
    const changed=apply(data.s,'jia',{type:'edit',id:data.id,content})
    const tasks=view(changed,'jia').tasks
    assert.equal(tasks.length,2)
    assert.ok(tasks.every(n=>n.status==='waiting'&&!n.previous))
    assert.deepEqual(view(changed,'observer').progress,[])
    assert.equal(view(changed,'peer').items.some(i=>i.id===data.request),false)
    const restored=apply(changed,'jia',{type:'edit',id:data.id,content:source})
    assert.equal(view(restored,'jia').tasks[0].status,'waiting')
  }
})
test('改变用途、类型、关键词或删除再恢复时，不把旧回复和验收接回去',()=>{
  for(const content of ['正文需要性能测试报告。','附录需要性能测试截图。','附录需要功能测试报告。','不再需要报告。']){
    const data=completed()
    const changed=apply(data.s,'jia',{type:'edit',id:data.id,content})
    assert.equal(view(changed,'peer').items.some(i=>i.id===data.request),false)
    assert.equal(view(changed,'peer').items.some(i=>i.id===data.reply),true)
    const restored=apply(changed,'jia',{type:'edit',id:data.id,content:source})
    assert.equal(view(restored,'jia').tasks[0].status,'waiting')
    assert.deepEqual(view(restored,'observer').progress,[])
  }
})
test('旧记录用原句当编号，读取不改源数据，重新保存后保留唯一关联并去除原句编号',()=>{
  const data=completed()
  const legacyId=data.id+'|附录需要性能测试报告'
  const old=structuredClone(data.s)
  old.items.find(i=>i.id===data.request).request.task=legacyId
  old.items.find(i=>i.id===data.reply).forNeed=legacyId
  old.reviews[0].id=legacyId
  old.progress[0].id=legacyId
  const stored=JSON.stringify(old)
  const task=view(old,'jia').tasks[0]
  assert.equal(task.status,'accepted')
  assert.doesNotMatch(task.id,/性能测试/)
  assert.equal(JSON.stringify(old),stored)
  const changed=apply(old,'jia',{type:'edit',id:data.id,content:'附录需用性能测试报告。'})
  retained(changed,{...data,task},'附录需用性能测试报告')
  assert.equal(JSON.stringify(changed).includes(legacyId),false)
})
test('撤回回复后再改动原句，不恢复失效验收或泄露原先的私密备注',()=>{
  const data=completed()
  let s=apply(data.s,'peer',{type:'remove',id:data.reply})
  s=apply(s,'jia',{type:'edit',id:data.id,content:'附录需用性能测试报告。'})
  const task=view(s,'jia').tasks[0]
  assert.equal(task.status,'waiting')
  assert.equal(task.previous,undefined)
  assert.equal(view(s,'observer').progress[0]?.status,'waiting')
  assert.doesNotMatch(JSON.stringify(view(s,'peer')),/私人备注|附录/)
})
