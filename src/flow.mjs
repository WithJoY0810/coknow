const randomUUID=()=>globalThis.crypto.randomUUID()

const roles = {jia:'项目负责人', yi:'前端开发', bing:'后端与测试', ding:'答辩材料'}
const names = {jia:'陈一舟', yi:'苏禾', bing:'陆远', ding:'林夏'}
const formats = ['image','video','text']
const kinds = [...formats,'script','test','note']
const check = (ok, msg='无效操作') => { if (!ok) throw new Error(msg) }
function text(s, max=100, optional=false) {
  check(typeof s==='string' && s.length<=max && (optional||s.trim()), '请检查文字长度和必填项')
  return s.trim()
}
function oneOf(value, list) {
  check(list.includes(value), '选项无效')
  return value
}
export function fresh(demo=false) {
  const members=Object.keys(roles).map(id=>({id,role:roles[id],name:demo?names[id]:roles[id]}))
  const project=demo ? {
    name:'校园活动报名系统', goal:'周五答辩 · 最后一个名额',version:'V2',build:'208',
    rule:'提交只代表申请，审核通过才占位。',split:true,
    question:'只剩 1 个名额，提交后尚未审核，还剩几个可分配名额？'
  } : {name:'我的项目',goal:'',version:'V1',build:'',rule:'',split:false,question:''}
  const state={demo,members,project,rev:0,items:[],needs:[],reviews:[],answers:{}}
  if (demo) {
    for (const [id,owner,kind,title,content] of [
      ['script','ding','script','答辩讲解稿','开场已定，可单独录制。\n答辩 PPT 需要待审核页面截图。\n视频第二段需要报名提交到获批的连续录屏。\n第二段旁白：提交即占位。'],
      ['shot','yi','image','报名 · 待审核页面截图','已提交报名，页面显示待审核。'],
      ['test','bing','test','名额扣减测试记录','剩余名额（提交前 → 提交后 → 审核通过后）\n1 → 1 → 0']
    ]) state.items.push({id,owner,kind,title,content,version:'V2',build:'208',to:'all',purpose:'答辩演示',sample:true})
  }
  return state
}

// Only affirmative, unambiguous phrases in the registration example carry a rule.
export function position(value) {
  if (!value || /[?？]|是否|如果|可能|假设|建议|暂定|拟定|不再|并非|不是|取消|改为|不能|不要|错误|原先|旧版|历史版本|上一版|下一版|待讨论/.test(value)) return null
  const submit=/提交(?:申请|报名)?(?:后)?(?:系统)?(?:即|立即|就|直接|便|成功即)(?:占用|占位|扣减|预留)/.test(value)
  const approval=/(?:审核通过|获批|审批通过)(?:后)?(?:才|才会|即|就|再)?(?:占位|占用|扣减|预留)/.test(value)
  return submit===approval?null:submit?'submit':'approval'
}

export function extract(content) {
  const results=[]
  for(const line of content.split(/[。\n；]/)) {
    const m=line.trim().match(/^(.{1,40}?)(?:需要|还缺|等待|缺少|需用|要用)(.{1,90}?)(截图|录屏|图片|视频|文档|报告|文本)$/)
    if (!m || /无需|不需要|不再|不缺/.test(line)) continue
    const kind=/截图|图片/.test(m[3])?'image':/录屏|视频/.test(m[3])?'video':'text'
    results.push({title:m[1].trim(),kind,material:m[3],query:m[2].trim(),sourceLine:line.trim()})
  }
  return results.slice(0,30)
}

// Keep the explanation on the exact code path that admitted a candidate.
function matchReason(target,item) {
  if(item.request || item.version!==target.version || target.kind!==item.kind ||
     (target.build && target.build!==item.build))return null
  if(item.replyId){
    if(item.to!==target.owner || item.build!==target.build)return null
    if(target.id && item.forNeed===target.id)return {by:'reply'}
    // Reusing a directed reply for another purpose requires the recipient's opt-in.
    if(!target.reuseReplies)return null
  }
  const title=item.title.toLowerCase(),content=item.content.toLowerCase()
  const locate=(word,by)=>title.includes(word)?{by,word,in:'title'}:content.includes(word)?{by,word,in:'content'}:null
  const exact=locate(target.query.trim().toLowerCase(),'phrase')
  if(exact)return exact
  const query=target.query.toLowerCase().replace(/一张|一段|完整|连续|页面|过程|操作|用于|相关|截图|录屏|图片|视频|演示|的/g,' ')
  const parts=query.match(/[\u4e00-\u9fff]{2}|[a-z0-9_-]{2,}/g) || []
  for (const word of parts){
    const partial=locate(word,'term')
    if(partial)return partial
  }
  return null
}
export function match(target,item) {
  return !!matchReason(target,item)
}

function signature(project,need) {
  return JSON.stringify([project.version,project.build,need.watch ? project.rule : ''])
}
function registrationConditions(rule){
  // Ignore only standalone presentation metadata. A line with a second
  // condition or a reference to registration must still trigger a review.
  return rule.split(/\r?\n/).filter(row=>
    !/^\s*封面(?:颜色|底色|背景色)\s*[:：]\s*[^。；;，,：:\n]{1,24}。?\s*$/.test(row) ||
    /提交|审核|名额|报名|占位|预留|获批|审批/.test(row)).join('\n').trim()
}
function sameConditions(stored,p,n){
  if(stored===signature(p,n))return true
  if(!stored||!n.origin||!n.watch||/封面/.test(n.query+n.title))return false
  const [version,build,rule]=JSON.parse(stored)
  return version===p.version && build===p.build && registrationConditions(rule)===registrationConditions(p.rule)
}
// A script starts with one opaque slot per extracted line. Once edited,
// persist the slots in the project state, never in a shared document.
function scriptNeeds(s,item){
  return extract(item.content).map((n,index)=>({
    ...n,id:item.id+'|'+(s.needSlots?.[item.id]?.[index]??index)
  }))
}
function requirementKey(n){
  return JSON.stringify([n.title,n.kind,n.material,n.query])
}
function uniqueNeeds(needs){
  const unique=new Map()
  for(const n of needs){
    const key=requirementKey(n)
    unique.set(key,unique.has(key)?null:n)
  }
  return unique
}
function updateNeedSlots(s,item,content){
  const old=uniqueNeeds(scriptNeeds(s,item))
  const next=extract(content)
  const unique=uniqueNeeds(next)
  const slots=next.map(n=>{
    const key=requirementKey(n)
    const previous=unique.get(key)&&old.get(key)
    return previous?previous.id.split('|')[1]:randomUUID()
  })
  if(slots.length)(s.needSlots??={})[item.id]=slots
  else if(s.needSlots)delete s.needSlots[item.id]
}

// Older snapshots used "scriptId|private sentence". Translate all four
// references together, including on read, without mutating the caller.
function migrateNeedLinks(state){
  const legacy=id=>id?.includes('|')&&!/^[^|]+\|[0-9a-f-]+$/.test(id)
  if(!state.items.some(i=>legacy(i.request?.task)||legacy(i.forNeed))&&
    !state.reviews.some(r=>legacy(r.id))&&!state.progress?.some(e=>legacy(e.id)))return state
  const s=structuredClone(state)
  const aliases=new Map()
  for(const item of s.items){
    if(item.kind!=='script')continue
    for(const n of uniqueNeeds(scriptNeeds(s,item)).values()){
      if(n)aliases.set(item.id+'|'+n.sourceLine,n.id)
    }
  }
  const resolve=id=>legacy(id)?aliases.get(id):id
  for(const i of s.items){
    if(i.request)i.request.task=resolve(i.request.task)
    if(i.forNeed)i.forNeed=resolve(i.forNeed)
  }
  s.items=s.items.filter(i=>!i.request||i.request.task)
  s.reviews=s.reviews.filter(r=>(r.id=resolve(r.id)))
  if(s.progress)s.progress=s.progress.filter(e=>(e.id=resolve(e.id)))
  return s
}
function tasksFor(s, who, items) {
  const p=s.project
  const manual=s.needs.filter(n=>n.owner===who && n.version===p.version)
  const auto=items.filter(i=>i.owner===who && i.kind==='script' && i.version===p.version)
    .flatMap(i=>scriptNeeds(s,i).map(n=>({...n,origin:i.id,
      owner:who,version:i.version,watch:/报名|名额|待审核|获批|审批/.test(n.query)})))
  const unique=new Map([...manual,...auto].map(n=>[n.id,n]))
  return [...unique.values()].map(n=>{
    const target={...n,build:p.build}
    const candidates=items.filter(i=>match(target,i)).reverse()
    const previous=s.reviews.findLast(r=>r.id===n.id && r.owner===who && candidates.some(i=>i.id===r.item))
    let candidate=candidates.find(i=>i.replyId&&i.forNeed===n.id)||candidates[0]
    let status=candidate?'ready':'waiting'
    if (previous) {
      if(previous.result==='accepted') {
        const confirmed=candidates.find(i=>i.id===previous.item)
        // A new delivery on the same request needs a fresh decision.
        if(candidate.replyId&&candidate.replyId===confirmed.replyId&&candidate.id!==confirmed.id)status='recheck'
        else{
          candidate=confirmed
          status=sameConditions(previous.signature,p,n)?'accepted':'recheck'
        }
      } else if (previous.item===candidate?.id) status=previous.result
    }
    const evidence=candidate?matchReason(target,candidate):null
    const shared=s.progress?.find(x=>x.owner===who && x.id===n.id)
    return {...target,status,candidate,previous,evidence,sharedAs:shared?.title}
  })
}

// A visible document is not automatically a reason to interrupt everyone.
// Only its author, a direct recipient, or the responsible lead checks it.
function reviewable(p,who,item){
  return (item.kind==='text'||item.kind==='script') && !item.request &&
    item.build===p.build && (item.owner===who||item.to===who||who==='jia')
}
function clauses(content){
  return content.split(/[。\n；]/).map(line=>line.trim()).filter(Boolean)
}
function timingEvidence(docs){
  const authors=new Map()
  for(const item of docs){
    for(const line of clauses(item.content)){
      const timing=position(line)
      if(!timing)continue
      const old=authors.get(item.owner)
      if(old && old.timing!==timing)authors.set(item.owner,{timing:null})
      else authors.set(item.owner,{timing,line,id:item.id})
    }
  }
  const evidence=[...authors.values()]
  const submit=evidence.find(e=>e.timing==='submit')
  const approval=evidence.find(e=>e.timing==='approval')
  return submit&&approval?{submit,approval}:null
}
function recordingTask(p,scripts,tasks){
  if(!p.split||!p.build)return
  const ready=scripts.filter(i=>i.build===p.build&&i.version===p.version&&
    clauses(i.content).some(line=>/^开场已(?:定|确认)(?:[，,]可单独录制)?$/.test(line))&&
    !/一镜到底|不可拆分|不能单独录|不(?:能|可|允许)分段|禁止分段|开场(?:未定|待定|需重录)/.test(i.content))
  for(const script of ready){
    const needs=tasks.filter(n=>n.origin===script.id&&n.version===p.version&&n.build===p.build)
    if(needs.some(n=>/开场|片头|开头/.test(n.title)&&n.status!=='accepted'))continue
    const videos=needs.filter(n=>n.kind==='video')
    if(videos.length===1&&!videos[0].candidate)return videos[0]
  }
}
function issues(s,who,items,tasks) {
  const p=s.project
  const current=items.filter(i=>i.version===p.version)
  const conflicts=[]
  const docs=current.filter(i=>reviewable(p,who,i))
  const scripts=docs.filter(i=>i.kind==='script' && i.owner===who)
  const ruleLines=clauses(p.rule).filter(line=>position(line))
  const rule=ruleLines.length && ruleLines.every(line=>position(line)===position(ruleLines[0]))?position(ruleLines[0]):null
  const reference=rule&&ruleLines[0]
  const discussion=ruleLines.length===0 && !p.question ? timingEvidence(docs) : null
  let compared=0
  for(const item of docs){
    for(const fact of comparableFacts(p.rule,item.content)){
      compared++
      if(fact.different)conflicts.push({kind:'fact',item,field:fact.field,line:fact.line,expected:fact.expected})
    }
  }
  if(reference)for(const item of docs){
    const lines=clauses(item.content).filter(x=>position(x))
    compared+=lines.length
    const line=lines.find(x=>rule!==position(x))
    if(line&&!conflicts.some(c=>c.item===item&&c.line===line))conflicts.push({kind:item.kind,item,line,reference})
  }
  const records=current.filter(i=>p.build&&i.kind==='test'&&i.build===p.build&&
    (s.custom||i.owner==='bing'||i.owner==='jia'))
  const traces=[]
  for(const item of records){
    for(const raw of item.content.split(/\r?\n/)){
      const line=raw.trim()
      const match=line.match(/^1\s*(?:→|->)\s*([01])\s*(?:→|->)\s*0$/)
      if(match)traces.push({id:item.id,trace:line,timing:match[1]==='1'?'approval':'submit'})
    }
  }
  const disputed=new Set(traces.map(t=>t.timing)).size>1
  const mismatch=rule&&traces.find(t=>t.timing!==rule)
  const testResult=!rule||!traces.length?'unknown':mismatch?'conflict':'consistent'
  if(mismatch)conflicts.push({kind:'test',item:records.find(i=>i.id===mismatch.id),line:mismatch.trace,reference,disputed})
  const trace=mismatch||traces[0]
  const start=recordingTask(p,scripts,tasks)
  const waiting=tasks.some(n=>n.kind==='video' && /报名|审批|获批/.test(n.query) && !n.candidate)
  const opportunity=waiting?current.findLast(i=>i.kind==='text' && i.build===p.build &&
    Date.now()-(i.updated||i.created)<86400000 && /(?:会|准备|计划)完整跑一遍审批/.test(i.content) &&
    !/不可|不允许|禁止|取消|不会/.test(i.content)):undefined
  const checks={
    scriptIds:scripts.map(i=>i.id),documentIds:docs.map(i=>i.id),compared,rule,hasTiming:ruleLines.length>0,
    testId:trace?.id||records.at(-1)?.id||null,trace:trace?.trace||'',traces,disputed
  }
  return {conflicts,discussion,testResult,canStart:!!start,startTaskId:start?.id,opportunity,checks}
}

// Only an explicitly shared review of this exact delivery can reopen a request.
// A private judgment, or a review for a different purpose, is invisible here.
function deliveryInfo(s,request,current){
  if(request.declined)return {delivery:'declined'}
  if(!current.has(request.request.task)||request.version!==s.project.version||request.build!==s.project.build||
    s.members.some(m=>m.left&&(m.id===request.to||m.id===request.owner)))return {delivery:'closed'}
  const reply=s.items.findLast(i=>i.replyId===request.id)
  if(!reply)return {delivery:'open'}
  const feedback=s.reviews.findLast(r=>r.notify&&r.item===reply.id&&r.id===request.request.task&&r.owner===request.owner)
  return feedback?.result==='rejected'?{delivery:'more',supplement:feedback.reason}:{delivery:'delivered'}
}

// Internal links for auto-extracted needs may contain an entire private sentence.
// Strip them before deriving candidates, conflicts or any other response fields.
function visibleItems(s,who){
  const visible=s.items.filter(i=>i.owner===who||i.to===who||(i.to==='all'&&!i.personal))
  const current=new Set(s.needs.filter(n=>n.version===s.project.version).map(n=>n.id))
  const linked=new Set(visible.filter(i=>i.request).map(i=>i.request.task.split('|')[0]))
  for(const script of s.items){
    if(script.kind==='script'&&linked.has(script.id)&&script.version===s.project.version)
      for(const n of scriptNeeds(s,script))current.add(n.id)
  }
  return visible.map(i=>{
    if(i.request){
      const info=deliveryInfo(s,i,current)
      const open=info.delivery!=='closed'&&info.delivery!=='declined'
      const request=i.owner===who?{...i.request,open}:{kind:i.request.kind,open}
      return {...i,...info,request}
    }
    if(i.forNeed && i.to!==who){
      const {forNeed,...safe}=i
      return safe
    }
    return i
  })
}

// Public progress only contains explicitly published labels and coarse states.
// No task IDs, keywords, materials, review comments or private denominators.
function sharedProgress(s,who,tasks){
  const byOwner=new Map([[who,tasks]])
  const active=new Set(s.members.filter(m=>!m.left).map(m=>m.id))
  const list=[]
  for(const entry of s.progress||[]){
    if(!active.has(entry.owner)||entry.version!==s.project.version)continue
    if(!byOwner.has(entry.owner))byOwner.set(entry.owner,tasksFor(s,entry.owner,visibleItems(s,entry.owner)))
    const task=byOwner.get(entry.owner).find(n=>n.id===entry.id)
    if(!task)continue
    const status=task.status==='accepted'?'accepted':task.status==='waiting'||task.status==='rejected'?'waiting':'review'
    list.push({owner:entry.owner,title:entry.title,status})
  }
  return list
}

// All derived information must be calculated from the viewer's accessible evidence.
export function view(s,who) {
  check(s.members.some(m=>m.id===who&&!m.left),'请选择有效成员')
  s=migrateNeedLinks(s)
  const items=visibleItems(s,who)
  const tasks=tasksFor(s,who,items)
  const findings=issues(s,who,items,tasks)
  const timing=s.project.questionKind==='timing'
  const eligible=s.members.filter(m=>!m.left&&(s.custom||['jia','bing'].includes(m.id)))
  const open=s.project.question && !(timing?findings.checks.hasTiming:s.project.rule)
  const ballot=open&&eligible.some(m=>m.id===who)?{
    timing,canAnswer:!s.answers[who],complete:eligible.every(m=>s.answers[m.id])
  }:null
  const answers={}
  if(ballot)for(const {id} of eligible){
    if((ballot.complete||id===who)&&s.answers[id])answers[id]=s.answers[id]
  }
  // Tie a shared review to the original request only for that exact purpose.
  // Never send the private need ID as part of feedback.
  const provided=new Map(s.items.filter(i=>i.owner===who).map(i=>[i.id,i]))
  const feedback=s.reviews.filter(r=>r.notify&&provided.has(r.item)).map(({owner,item,result,reason,at,id})=>{
    const delivery=provided.get(item)
    const entry={owner,item,result,reason,at}
    if(delivery.replyId&&delivery.forNeed===id)entry.requestId=delivery.replyId
    return entry
  })
  return {demo:s.demo,custom:!!s.custom,me:who,members:s.members,project:s.project,items,tasks,ballot,answers,feedback,
    progress:sharedProgress(s,who,tasks),
    ...findings}
}

export function apply(state,who,action) {
  const s=structuredClone(migrateNeedLinks(state))
  const v=view(s,who), p=s.project
  const ids=s.members.filter(m=>!m.left).map(m=>m.id)
  const item=s.items.find(i=>i.id===action.id)
  switch(action.type) {
    case 'invite': {
      check(s.custom && who==='jia','只有项目负责人可以邀请成员')
      s.invite=action.cancel?null:{code:randomUUID(),expires:Date.now()+86400000}
      break
    }
    case 'kick':{
      check(s.custom && who==='jia' && action.id!=='jia' && s.access.some(x=>x.member===action.id),'无法移除成员')
      s.access=s.access.filter(x=>x.member!==action.id)
      s.members.find(m=>m.id===action.id).left=true
      delete s.answers[action.id]
      if(s.progress)s.progress=s.progress.filter(e=>e.owner!==action.id)
      s.invite=null
      break
    }
    case 'project': {
      check(who==='jia','只有负责人可以确认项目规则')
      const c=action.changes
      for (const k of ['name','goal','rule','question','version','build']) {
        if (Object.hasOwn(c,k)) p[k]=text(c[k],['build','version'].includes(k)?32:300,!['name','version'].includes(k))
      }
      if(c.split!==undefined) p.split=oneOf(c.split,[true,false])
      if(c.questionKind!==undefined)p.questionKind=oneOf(c.questionKind,['manual','timing'])
      else if(p.question!==state.project.question)delete p.questionKind
      if(!p.question||p.questionKind==='manual')delete p.questionKind
      if(['rule','question','questionKind','version'].some(k=>p[k]!==state.project[k]))s.answers={}
      break
    }
    case 'profile':{
      const name=text(action.name,20)
      check(!s.members.some(m=>m.id!==who&&!m.left&&m.name===name),'已有同名成员，请换个昵称')
      const me=s.members.find(m=>m.id===who)
      me.name=name
      if(s.custom&&who!=='jia'&&action.role!==undefined)me.role=text(action.role,25,true)||'项目成员'
      break
    }
    case 'publish':
    case 'unpublish':{
      const task=v.tasks.find(n=>n.id===action.id)
      check(s.custom && task,'只能管理自己当前的交接进展')
      s.progress=(s.progress||[]).filter(e=>e.owner!==who||e.id!==task.id)
      if(action.type==='publish'){
        const title=text(action.title,80)
        check(!s.progress.some(e=>e.owner===who&&e.version===p.version&&e.title===title),'请为不同的交接使用不同的公开标题')
        s.progress.push({owner:who,id:task.id,title,version:p.version})
      }
      break
    }
    case 'decline':{
      check(s.custom&&item?.request&&item.to===who&&!item.declined&&ids.includes(item.owner),'只能回应发给自己的有效请求')
      check(v.items.find(i=>i.id===item.id)?.delivery==='open','已交付或过期的请求无法拒绝')
      item.declined={reason:text(action.reason??'',150,true)}
      break
    }
    case 'decide': {
      check(who==='jia'&&v.ballot?.timing&&v.ballot.complete,'请负责人在全员作答后定案')
      const timing=oneOf(action.timing,['approval','submit'])
      const clause=timing==='approval'?'审核通过才占位。':'提交即占位。'
      p.rule=text([p.rule,clause].filter(Boolean).join('\n'),300)
      p.question=''
      delete p.questionKind
      s.answers={}
      break
    }
    case 'answer':
      check(v.ballot?.canAnswer,'无法作答')
      s.answers[who]=text(action.answer,80)
      break
    case 'need':
      s.needs.push({id:randomUUID(),owner:who,title:text(action.title),query:text(action.query),
        kind:oneOf(action.kind,formats),version:p.version,watch:action.watch===true,reuseReplies:action.reuseReplies===true})
      break
    case 'cancel':
      check(s.needs.some(n=>n.id===action.id && n.owner===who),'只能取消自己的需求')
      s.needs=s.needs.filter(n=>n.id!==action.id)
      s.items=s.items.filter(i=>!(i.owner===who&&i.request?.task===action.id))
      s.reviews=s.reviews.filter(r=>!(r.owner===who&&r.id===action.id))
      if(s.progress)s.progress=s.progress.filter(e=>!(e.owner===who&&e.id===action.id))
      break
    case 'add': {
      const d=action.item
      const meta={title:text(d.title,160),content:text(d.content,32000,true),kind:oneOf(d.kind,kinds),
        version:text(d.version,32),build:text(d.build,32,true),to:oneOf(d.to,s.custom?['private','all',...ids]:['all',...ids]),
        purpose:text(d.purpose??'',150,true)}
      if(s.custom&&['image','video'].includes(meta.kind))check(action.attachment?.mime?.startsWith(meta.kind+'/'),'请选择对应的图片或视频文件')
      check(meta.to!==who,'不能发给自己')
      if(s.custom && d.to==='private'){meta.personal=true;meta.to='private'}
      check(meta.content||action.attachment,'需要内容或附件')
      if(action.requestId){
        const task=v.tasks.find(n=>n.id===action.requestId)
        check(task&&ids.includes(meta.to)&&meta.kind==='text'&&!action.attachment&&!action.replyId,'请选择接收人和有效需求')
        check(meta.version===p.version&&meta.build===p.build,'请核对需求的版本和程序包')
        const pending=v.items.some(i=>i.owner===who&&i.request?.task===task.id&&i.request.open)
        check(!pending,'这项需求已经发给队友，如需改派请先撤回原请求')
        meta.request={task:task.id,kind:task.kind}
      }
      if(action.replyId){
        // Resolve the link server-side. The recipient never needs the original task ID.
        const received=v.items.find(i=>i.id===action.replyId&&i.to===who&&i.request)
        if(received&&(received.version!==p.version||received.build!==p.build))throw Error('交付版本或程序包已变更，原请求已失效')
        check(received?.request.open,'请求已失效，请联系发起人')
        const request=s.items.find(i=>i.id===action.replyId)
        check(meta.to===request.owner&&meta.kind===request.request.kind,'请按请求类型回复给原请求人')
        check(meta.version===p.version&&meta.build===p.build,'交付版本需要与当前请求一致')
        meta.forNeed=request.request.task
        meta.replyId=request.id
      }
      s.items.push({...meta,owner:who,id:randomUUID(),created:Date.now(),
        ...(action.attachment?{attachment:action.attachment}:{})})
      break
    }
    case 'visibility':
      check(s.custom && item?.owner===who,'仅分享者能更改范围')
      check(!item.request&&!item.replyId,'定向交接请撤回后重新发送')
      item.to=oneOf(action.to,['private','all',...ids.filter(x=>x!==who)])
      item.personal=item.to==='private'
      s.reviews=s.reviews.filter(r=>r.item!==item.id||item.to==='all'||item.to===r.owner||r.owner===who)
      break
    case 'remove':
    case 'sync':
    case 'edit':
      check(item?.owner===who,'只能由分享者本人修改或撤回')
      if(action.type==='remove') s.items=s.items.filter(i=>i!==item)
      else {
        if (action.type==='sync') check(['text','script','test'].includes(item.kind) && item.to==='all' && !item.attachment,'仅限团队共享的纯文字资料')
        else check(item.kind==='script','仅支持直接修改自己的讲解稿')
        const content=text(action.content,32000)
        if(item.kind==='script'&&content!==item.content)updateNeedSlots(s,item,content)
        item.content=content
        item.updated=Date.now()
      }
      if(item.kind==='script'){
        if(action.type==='remove'&&s.needSlots)delete s.needSlots[item.id]
        const remaining=new Set(action.type==='remove'?[]:scriptNeeds(s,item).map(n=>n.id))
        const obsolete=id=>id?.startsWith(item.id+'|')&&!remaining.has(id)
        if(s.progress)s.progress=s.progress.filter(e=>!obsolete(e.id))
        s.items=s.items.filter(i=>!obsolete(i.request?.task))
        s.reviews=s.reviews.filter(r=>!obsolete(r.id))
        for(const i of s.items)if(obsolete(i.forNeed))delete i.forNeed
      }
      s.reviews=s.reviews.filter(r=>r.item!==item.id)
      break
    case 'review': {
      const task=v.tasks.find(t=>t.id===action.id)
      check(task && task.candidate && task.candidate.id===action.item,'仅接收人可以核实当前候选材料')
      const result=oneOf(action.result,['received','accepted','rejected'])
      s.reviews.push({id:task.id,owner:who,item:action.item,result,
        signature:signature(p,task),reason:text(action.reason??'',200,true),at:Date.now(),
        notify:action.notify===true && task.candidate.owner!==who})
      break
    }
    case 'undo-review': {
      const task=v.tasks.find(n=>n.id===action.id)
      const last=task?.previous
      check(last && task.candidate?.id===action.item && last.item===action.item &&
        last.owner===who && last.at===action.at,'只能撤销自己对当前材料的最近一次判断')
      s.reviews.splice(s.reviews.lastIndexOf(last),1)
      break
    }
    case 'sample':
      check(s.demo && !s.custom && who==='ding','仅演示接收者可模拟资料')
      return apply(s,'yi',{type:'add',item:{title:'报名提交到获批的连续录屏',kind:'video',
        content:'【模拟素材】包含提交申请、待审核、审核通过三个片段。',to:'all',version:p.version,build:p.build}})
    case 'reset':
      check(s.demo && !s.custom,'只能重置示例项目')
      return fresh(true)
    default: throw new Error('未识别的操作')
  }
  s.rev++
  return s
}

// Explicit key/value lines keep suggestions auditable across different projects.
function facts(raw) {
  const map=new Map()
  for(const row of raw.split(/[\n。；]/)) {
    const line=row.trim()
    const m=line.match(/^([^：:？?]{1,24})[：:]\s*([^？?]{1,80})$/)
    if(!m || /拟定|暂定|建议|可能|如果|是否|假设|旧版|历史版本|上一版|下一版|待讨论/.test(line))continue
    const key=m[1].trim(), val=m[2].trim()
    if(key&&val)map.set(key,map.has(key)?null:{line,val})
  }
  return map
}
function comparableFacts(rules,script){
  const ref=facts(rules),result=[]
  for(const [field,entry] of facts(script)){
    const target=ref.get(field)
    if(target&&entry)result.push({line:entry.line,expected:target.line,field,different:entry.val!==target.val})
  }
  return result
}
export function compareFacts(rules,script){
  const first=comparableFacts(rules,script).find(f=>f.different)
  if(first)return {line:first.line,expected:first.expected,field:first.field}
}
export function workspace(name,goal='',rule='',displayName='我') {
  const data=fresh(false)
  data.custom=true
  data.members=[{id:'jia',name:text(displayName,20),role:'项目负责人'}]
  data.project={...data.project,name:text(name,60),goal:text(goal,180,true),rule:text(rule,300,true)}
  data.access=[]
  return data
}
