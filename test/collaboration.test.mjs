import {test} from 'node:test'
import assert from 'node:assert/strict'
import {apply,view,workspace} from '../src/flow.mjs'

function team(){
  const s=workspace('软件创新大赛','','','林夏')
  s.members.push({id:'a',name:'阿乐',role:'演示'},{id:'b',name:'小青',role:'数据'})
  s.access.push({account:'A',member:'a'},{account:'B',member:'b'})
  return s
}
function add(to,content,params={}){
  return {type:'add',item:{kind:'text',title:'交接资料',content,to,version:'V1',build:''},...params}
}
function request(){
  let s=team()
  const script=add('private','内部讲稿需要预算文档。')
  script.item.kind='script'
  s=apply(s,'jia',script)
  const task=view(s,'jia').tasks[0]
  const send=add('a','请给我报价',{requestId:task.id})
  s=apply(s,'jia',send)
  return {s,task,send,id:s.items.at(-1).id}
}

test('私人讲稿提取的原句、内部编号与关键词都不出现在队友收到的请求、回复和派生结果中',()=>{
  let {s,id,send}=request()
  const received=view(s,'a')
  assert.deepEqual(received.items[0].request,{kind:'text',open:true})
  assert.doesNotMatch(JSON.stringify(received),/内部讲稿|预算/)
  assert.throws(()=>apply(s,'jia',send),/已经发给/)
  s=apply(s,'a',add('jia','三百元',{replyId:id}))
  assert.equal(view(s,'jia').tasks[0].evidence.by,'reply')
  assert.equal(view(s,'a').items[1].forNeed,undefined)
  assert.doesNotMatch(JSON.stringify(view(s,'a')),/内部讲稿|预算/)
  assert.deepEqual(view(s,'b').items,[])
  assert.throws(()=>apply(s,'b',add('jia','越权交付',{replyId:id})),/失效/)
  assert.throws(()=>apply(s,'a',add('b','发错人',{replyId:id})),/原请求人/)
})

test('发出的请求本身不充当文字材料，拒绝只对双方可见，改派后可交付',()=>{
  let s=apply(team(),'jia',{type:'need',kind:'text',title:'手册',query:'报价'})
  const requestId=s.needs[0].id
  s=apply(s,'jia',add('a','请给我报价',{requestId}))
  assert.equal(view(s,'jia').tasks[0].status,'waiting')
  const id=s.items[0].id
  assert.throws(()=>apply(s,'b',{type:'decline',id}),/自己/)
  s=apply(s,'a',{type:'decline',id,reason:'这周出差'})
  assert.equal(view(s,'jia').items[0].declined.reason,'这周出差')
  assert.doesNotMatch(JSON.stringify(view(s,'b')),/出差|报价/)
  assert.throws(()=>apply(s,'a',add('jia','过期回复',{replyId:id})),/失效/)
  s=apply(s,'jia',add('b','请提供报价',{requestId}))
  s=apply(s,'b',add('jia','三百元',{replyId:s.items.at(-1).id}))
  assert.equal(view(s,'jia').tasks[0].candidate.owner,'b')
  s=apply(s,'jia',{type:'cancel',id:requestId})
  assert.equal(view(s,'jia').tasks.length,0)
  assert.equal(view(s,'a').items.length,0)
  assert.equal(view(s,'b').items.length,1,'保留交付者自己的文件')
})

test('明确通知的补交请求仅针对对应交接，私人判断不改变对方状态，撤销后可重新验收',()=>{
  let {s,id,task}=request()
  s=apply(s,'a',add('jia','第一稿',{replyId:id}))
  const item=s.items.at(-1).id
  const review={type:'review',id:task.id,item,result:'rejected',reason:'未核实报价'}
  const provider=view(s,'a')
  s=apply(s,'jia',review)
  assert.deepEqual(view(s,'a'),provider)
  s=apply(s,'jia',{...review,notify:true,reason:'补一项税费'})
  assert.equal(view(s,'a').items[0].delivery,'more')
  assert.equal(view(s,'a').items[0].supplement,'补一项税费')
  assert.doesNotMatch(JSON.stringify(view(s,'a')),/未核实|内部讲稿|预算/)
  assert.deepEqual(view(s,'b').feedback,[])
  s=apply(s,'jia',{type:'undo-review',id:task.id,item,at:s.reviews.at(-1).at})
  assert.deepEqual(view(s,'a'),provider)
  s=apply(s,'jia',{...review,notify:true})
  s=apply(s,'a',add('jia','含税金额',{replyId:id}))
  assert.equal(view(s,'a').items[0].delivery,'delivered')
  assert.equal(view(s,'jia').tasks[0].status,'ready')
  assert.equal(view(s,'jia').tasks[0].candidate.content,'含税金额')
})

test('同一份材料用在两项需求时，补交要求仍指向对应的用途',()=>{
  let {s,id,task}=request()
  s=apply(s,'a',add('jia','报价单',{replyId:id}))
  const item=s.items.at(-1).id
  const review={type:'review',id:task.id,item,result:'rejected',notify:true}
  s=apply(s,'jia',{...review,reason:'请补充单价'})
  s=apply(s,'jia',{type:'need',title:'相同关键词',kind:'text',query:'报价单'})
  assert.equal(view(s,'jia').tasks.find(t=>t.id===s.needs[0].id).status,'waiting')
  s=apply(s,'jia',{type:'need',title:'竞赛报销',kind:'text',query:'报价单',reuseReplies:true})
  assert.equal(view(s,'jia').tasks.find(t=>t.id===s.needs[1].id).candidate.id,item)
  s=apply(s,'jia',{...review,id:s.needs[1].id,reason:'请补充开票信息'})
  const visible=view(s,'a')
  assert.equal(visible.feedback.length,2)
  assert.equal(visible.items[0].supplement,'请补充单价')
  assert.deepEqual(visible.feedback.filter(r=>r.requestId===id).map(r=>r.reason),['请补充单价'])
  assert.doesNotMatch(JSON.stringify(visible),/内部讲稿|竞赛报销/)
})

test('进展必须由本人另起公开标题，团队只收到名称、成员和状态，撤回与改稿同步生效',()=>{
  let {s,id,task}=request()
  const publish={type:'publish',id:task.id,title:'印刷成本'}
  const progress=status=>assert.deepEqual(view(s,'b').progress,[{owner:'jia',title:'印刷成本',status}])
  assert.deepEqual(view(s,'b').progress,[])
  assert.throws(()=>apply(s,'a',publish),/自己/)
  assert.throws(()=>apply(s,'jia',{...publish,title:' '}),/必填项/)
  s=apply(s,'jia',publish)
  progress('waiting')
  s=apply(s,'a',add('jia','试印报告',{replyId:id}))
  progress('review')
  s=apply(s,'jia',{type:'review',id:task.id,item:s.items.at(-1).id,result:'accepted',reason:'材料有效'})
  progress('accepted')
  assert.doesNotMatch(JSON.stringify(view(s,'b')),/试印|内部讲稿|预算|材料有效|报价/)
  s=apply(s,'a',{type:'remove',id:s.items.at(-1).id})
  progress('waiting')
  s=apply(s,'jia',{type:'unpublish',id:task.id})
  assert.deepEqual(view(s,'b').progress,[])
  s=apply(s,'jia',publish)
  s=apply(s,'jia',{type:'edit',id:task.origin,content:'不再需要印刷。'})
  assert.deepEqual(view(s,'b').progress,[])
  assert.equal(view(s,'a').items.length,0)
})

test('移除成员会收回邀请码、作答和公开进展，已过期版本不能继续交付',()=>{
  let {s,id}=request()
  s=apply(s,'jia',{type:'project',changes:{version:'V2',question:'谁签字？'}})
  assert.equal(view(s,'a').items[0].delivery,'closed')
  assert.throws(()=>apply(s,'a',add('jia','旧资料',{replyId:id})),/交付版本/)
  assert.throws(()=>apply(s,'a',{type:'decline',id}),/过期/)
  assert.throws(()=>apply(s,'a',{type:'profile',name:'小青'}),/同名/)
  s=apply(s,'a',{type:'profile',name:'阿乐',role:'摄影'})
  assert.equal(view(s,'b').members[1].role,'摄影')
  s=apply(s,'a',{type:'need',title:'照片',query:'签名',kind:'image'})
  s=apply(s,'a',{type:'publish',title:'签名照',id:s.needs[0].id})
  s=apply(s,'a',{type:'answer',answer:'组长'})
  s=apply(s,'jia',{type:'invite'})
  s=apply(s,'jia',{type:'kick',id:'a'})
  assert.equal(s.invite,null)
  assert.deepEqual(s.answers,{})
  assert.deepEqual(view(s,'b').progress,[])
  assert.throws(()=>view(s,'a'),/有效成员/)
})
