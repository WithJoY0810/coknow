// Text only. The server selects the evidence visible to this member.
// Callers escape project data when rendering it as HTML.
// Use only the viewer's snapshot. Never infer team progress from private tasks.
export function nextStep(s){
  const {ballot,items,tasks,progress,me}=s
  if(ballot?.canAnswer)return {kind:'answer'}
  if(ballot?.complete&&me==='jia')return {kind:'decide'}
  if(s.conflicts.length)return {kind:'conflict',conflict:s.conflicts[0]}
  if(s.checks.disputed)return {kind:'disputed'}
  if(s.discussion)return {kind:'discussion'}
  const waiting=i=>i.delivery==='open'||i.delivery==='more'
  const req=items.findLast(i=>i.to===me&&i.request?.open&&waiting(i))
  if(req&&s.custom)return {kind:'reply',req}
  const outstanding=tasks.find(n=>n.candidate?.replyId&&n.status==='accepted'&&
    items.some(i=>i.id===n.candidate.replyId&&i.request?.task===n.id&&i.delivery==='more'))
  if(outstanding)return {kind:'outstanding',task:outstanding}
  const review=tasks.find(n=>n.candidate&&!['accepted','rejected'].includes(n.status))
  if(review)return {kind:'review',task:review}
  if(ballot)return {kind:ballot.complete?'waitingDecision':'waitingAnswers'}
  const pending=tasks.filter(n=>n.status!=='accepted')
  const solo=s.members.filter(m=>!m.left).length===1
  if(pending.length){
    const task=pending.find(t=>t.id===s.startTaskId)||
      pending.find(t=>!items.some(i=>i.owner===me&&i.request?.task===t.id&&waiting(i)))||pending[0]
    return {kind:solo&&!task.candidate&&task.id!==s.startTaskId&&s.custom?'supply':'need',task,count:pending.length}
  }
  if(s.custom&&solo&&!items.length&&!tasks.length)return {kind:'start'}
  if(s.custom)return {kind:'team',gap:progress.find(e=>e.status!=='accepted')}
  return {kind:'overview'}
}

export function checkSummary({items,project,tasks,conflicts,checks,testResult,discussion}){
  const sources=items.filter(i=>i.version===project.version && !i.request)
  const matches=tasks.filter(n=>n.candidate).length
  const derived=tasks.filter(n=>n.origin).length
  const compared=checks.compared+(testResult==='unknown'?0:1)
  let comparison='没有可比对的同名字段或明确的占位说法'
  if(!project.rule)comparison='还没有正式规则'
  else if(!checks.documentIds.length)comparison='未找到适用于本次版本和程序包的核对资料'
  if(compared)comparison=`比对 ${compared} 项，未发现明确差异`

  if(discussion)comparison='两份材料对占位时机的说法不同，需确认适用条件'
  if(conflicts.length)comparison=`${conflicts[0].item.title} 与项目规则有差异`
  if(checks.disputed)comparison='同一程序包的实测记录相互矛盾，待核实'
  return {sources,matches,derived,comparison,compared}
}

export function matchSummary(task){
  const reason=task.evidence
  if(!reason)return '你可以查看的材料中，暂时没有同时符合类型、版本和关键词的候选。'
  if(reason.by==='reply')return '队友直接回复了这条需求，资料类型和版本符合要求。'
  const source=reason.in==='title'?'标题':'正文或说明'
  return source+(reason.by==='term'?'部分匹配':'命中关键词')+'「'+reason.word+'」'
}

export function conflictName(c){
  if(c.disputed)return '实测记录相互矛盾，待核实'
  if(c.kind==='text')return '文字资料和报名规则有出入'
  return c.kind==='test'?'实测记录与规则不一致':c.kind==='fact'?'「'+c.field+'」有两种写法':'讲解稿和报名规则有出入'
}

export function testSummary(s){
  if(s.checks.disputed)return '同一程序包有两种名额变化，结果待核实。请检查测试条件和原始记录。同知未运行被测程序。'
  if(!s.project.build)return '未指定程序包，不核对实测记录。'
  if(!s.checks.testId)return '未找到相同程序包的可用实测记录。'
  if(!s.checks.trace)return '当前记录中没有可识别的名额变化序列。'
  if(s.testResult==='unknown')return '缺少明确的占位规则，记录仅供查看。'
  const timing=/1\s*(?:→|->)\s*1/.test(s.checks.trace)?'获批后才扣减':'提交时就扣减'
  return '记录显示'+timing+'，与当前规则'+(s.testResult==='consistent'?'一致':'不一致')+'。同知未运行被测程序。'
}

// Only offer replacement of a complete, unique clause in the current draft.
// A similar substring elsewhere or an edit made since detection must not be overwritten.
export function proposedEdit(text,c){
  if(!c||c.item?.kind!=='script')return null
  const clauses=[...text.matchAll(/[^。\n；]+/g)].filter(m=>m[0].trim()===c.line)
  if(clauses.length!==1)return null
  const raw=clauses[0][0]
  const at=clauses[0].index+raw.indexOf(c.line)
  const prefix=c.line.match(/^.*?[：:]/)?.[0]||''
  const value=c.expected||prefix+c.reference
  return {at,end:at+c.line.length,value}
}
