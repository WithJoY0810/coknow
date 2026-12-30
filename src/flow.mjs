import { randomUUID } from 'node:crypto'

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
  if (!value || /[?？]|是否|如果|可能|假设|建议|拟定|不再|并非|不是|取消|改为|不能|不要|错误|原先|旧版/.test(value)) return null
  const submit=/提交(?:申请|报名)?(?:后)?(?:即|立即|就|直接|便|成功即)(?:占用|占位|扣减|预留)/.test(value)
  const approval=/(?:审核通过|获批|审批通过)(?:后)?(?:才|才会|即|就|再)?(?:占位|占用|扣减|预留)/.test(value)
  return submit===approval?null:submit?'submit':'approval'
}

export function extract(content) {
  const results=[]
  for(const line of content.split(/[。\n；]/)) {
    const m=line.trim().match(/^(.{1,40}?)(?:需要|还缺|等待|缺少|需用|要用)(.{1,90}?)(截图|录屏|图片|视频|文档|报告|文本)$/)
    if (!m || /无需|不需要|不再|不缺/.test(line)) continue
    const kind=/截图|图片/.test(m[3])?'image':/录屏|视频/.test(m[3])?'video':'text'
    results.push({title:m[1].trim(),kind,query:m[2].trim(),sourceLine:line.trim()})
  }
  return results.slice(0,30)
}

export function match(target,item) {
  if(item.version!==target.version || target.kind!==item.kind ||
     (target.build && target.build!==item.build)) return false
  const hay=(item.title+' '+item.content).toLowerCase()
  const query=target.query.toLowerCase().replace(/一张|一段|完整|连续|页面|过程|操作|用于|相关|截图|录屏|图片|视频|演示|的/g,' ')
  const parts=query.match(/[\u4e00-\u9fff]{2}|[a-z0-9_-]{2,}/g) || []
  return parts.some(word=>hay.includes(word))
}

function signature(project,need) {
  return JSON.stringify([project.version,project.build,need.watch ? project.rule : ''])
}
function tasksFor(s, who, items) {
  const p=s.project
  const manual=s.needs.filter(n=>n.owner===who && n.version===p.version)
  const auto=items.filter(i=>i.owner===who && i.kind==='script' && i.version===p.version)
    .flatMap(i=>extract(i.content).map(n=>({...n,id:i.id+'|'+n.sourceLine,origin:i.id,
      owner:who,version:i.version,watch:/报名|名额|待审核|获批|审批/.test(n.query)})))
  const unique=new Map([...manual,...auto].map(n=>[n.id,n]))
  return [...unique.values()].map(n=>{
    const target={...n,build:p.build}
    const candidates=items.filter(i=>match(target,i)).reverse()
    const previous=s.reviews.findLast(r=>r.id===n.id && r.owner===who && candidates.some(i=>i.id===r.item))
    let candidate=candidates[0]
    let status=candidate?'ready':'waiting'
    if (previous) {
      if(previous.result==='accepted') {
        candidate=candidates.find(i=>i.id===previous.item)
        status=previous.signature===signature(p,n)?'accepted':'recheck'
      } else if (previous.item===candidate?.id) status=previous.result
    }
    return {...target,status,candidate,previous}
  })
}

function issues(s,who,items,tasks) {
  const p=s.project
  const current=items.filter(i=>i.version===p.version)
  const conflicts=[]
  const rule=position(p.rule)
  const scripts=current.filter(i=>i.kind==='script' && i.owner===who)
  if(rule) for (const item of scripts) {
    const line=item.content.split(/[。\n；]/).find(x=>position(x) && rule!==position(x))
    if(line) conflicts.push({kind:'script',item,line})
  }
  const test=p.build && current.findLast(i=>i.kind==='test' && i.build===p.build &&
    (i.owner==='bing'|| i.owner==='jia'))
  const trace=test && test.content.match(/^\s*1\s*(?:→|->)\s*([01])\s*(?:→|->)\s*0\s*$/m)
  let testResult='unknown'
  if(rule && trace) {
    testResult=(trace[1]==='1')===(rule==='approval')?'consistent':'conflict'
    if(testResult==='conflict') conflicts.push({kind:'test',item:test,line:trace[0].trim()})
  }
  const canStart=p.split && tasks.some(n=>n.kind==='video' && n.status!=='accepted') &&
    scripts.some(i=>/开场已定|开场已确认/.test(i.content) && !/一镜到底|不可拆分|不能单独录/.test(i.content))
  const waiting=tasks.some(n=>n.kind==='video' && /报名|审批|获批/.test(n.query) && !n.candidate)
  const opportunity=waiting?current.findLast(i=>i.kind==='text' && i.build===p.build &&
    Date.now()-(i.updated||i.created)<86400000 && /(?:会|准备|计划)完整跑一遍审批/.test(i.content) &&
    !/不可|不允许|禁止|取消|不会/.test(i.content)):undefined
  return {conflicts,testResult,canStart,opportunity}
}

// All derived information must be calculated from the viewer's accessible evidence.
export function view(s,who) {
  check(s.members.some(m=>m.id===who),'请选择有效成员')
  const items=s.items.filter(i=>i.to==='all'||i.to===who||i.owner===who)
  const tasks=tasksFor(s,who,items)
  const answers={}
  if(['jia','bing'].includes(who)){
    if(s.answers[who]) answers[who]=s.answers[who]
    if(s.answers.jia && s.answers.bing) Object.assign(answers,s.answers)
  }
  const feedback=s.reviews.filter(r=>r.notify && items.some(i=>i.id===r.item&&i.owner===who)).
    map(({owner,item,result,reason,at})=>({owner,item,result,reason,at}))
  return {demo:s.demo,me:who,members:s.members,project:s.project,items,tasks,answers,feedback,
    ...issues(s,who,items,tasks)}
}

export function apply(state,who,action) {
  const s=structuredClone(state)
  const v=view(s,who), p=s.project
  const ids=s.members.map(m=>m.id)
  const item=s.items.find(i=>i.id===action.id)
  switch(action.type) {
    case 'project': {
      check(who==='jia','只有负责人可以确认项目规则')
      const c=action.changes
      for (const k of ['name','goal','rule','question','version','build']) {
        if (Object.hasOwn(c,k)) p[k]=text(c[k],['build','version'].includes(k)?32:300,!['name','version'].includes(k))
      }
      if(c.split!==undefined) p.split=oneOf(c.split,[true,false])
      if(['rule','question','version'].some(k=>p[k]!==state.project[k])) s.answers={}
      break
    }
    case 'profile':
      s.members.find(m=>m.id===who).name=text(action.name,20)
      break
    case 'answer':
      check(['jia','bing'].includes(who) && !p.rule && p.question && !s.answers[who],'无法作答')
      s.answers[who]=text(action.answer,80)
      break
    case 'need':
      s.needs.push({id:randomUUID(),owner:who,title:text(action.title),query:text(action.query),
        kind:oneOf(action.kind,formats),version:p.version,watch:action.watch===true})
      break
    case 'cancel':
      check(s.needs.some(n=>n.id===action.id && n.owner===who),'只能取消自己的需求')
      s.needs=s.needs.filter(n=>n.id!==action.id)
      break
    case 'add': {
      const d=action.item
      const meta={title:text(d.title,160),content:text(d.content,32000,true),kind:oneOf(d.kind,kinds),
        version:text(d.version,32),build:text(d.build,32,true),to:oneOf(d.to,['all',...ids]),
        purpose:text(d.purpose??'',150,true)}
      check(meta.to!==who,'不能发给自己')
      check(meta.content||action.attachment,'需要内容或附件')
      s.items.push({...meta,owner:who,id:randomUUID(),created:Date.now(),
        ...(action.attachment?{attachment:action.attachment}:{})})
      break
    }
    case 'remove':
    case 'sync':
    case 'edit':
      check(item?.owner===who,'只能由分享者本人修改或撤回')
      if(action.type==='remove') s.items=s.items.filter(i=>i!==item)
      else {
        if (action.type==='sync') check(['text','script','test'].includes(item.kind) && item.to==='all' && !item.attachment,'仅限团队共享的纯文字资料')
        else check(item.kind==='script','仅支持直接修改自己的讲解稿')
        item.content=text(action.content,32000)
        item.updated=Date.now()
      }
      s.reviews=s.reviews.filter(r=>r.item!==item.id && (!r.id.startsWith(item.id+'|') ||
        (action.type==='edit' && item.content.includes(r.id.slice(item.id.length+1)))))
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
    case 'sample':
      check(s.demo && who==='ding','仅演示接收者可模拟资料')
      return apply(s,'yi',{type:'add',item:{title:'报名提交到获批的连续录屏',kind:'video',
        content:'【模拟素材】包含提交申请、待审核、审核通过三个片段。',to:'all',version:p.version,build:p.build}})
    case 'reset':
      check(s.demo,'试用项目不能重置演示数据')
      return fresh(true)
    default: throw new Error('未识别的操作')
  }
  s.rev++
  return s
}
