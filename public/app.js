import {parseFile,excerptChoice,scan} from './files.js'
import {nextStep,checkSummary,matchSummary,conflictName,testSummary,proposedEdit} from './evidence.js'
const $=s=>document.querySelector(s)
const app=$('#app'),modal=$('#modal')
const esc=v=>String(v??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]))
const icon=(name,size=18)=>I(name==='script'||name==='text'?'file':name,size)
const brand=()=>`<div class="brand">${logo}<b>同知</b><small>CoKnow</small></div>`
const btn=(label,act,style='',symbol='',data='')=>`<button type="button" data-act="${act}" data-key="${esc(data)}" class="${style}">${symbol?icon(symbol):''}${esc(label)}</button>`
const kinds={text:'文字资料',script:'讲解稿',test:'测试记录',image:'截图',video:'录屏',note:'个人 AI 摘录'}
const status={ready:'待确认',waiting:'缺材料',received:'已收到',accepted:'已确认',rejected:'待补充',recheck:'需复查'}
const links={home:'交接台',folder:'项目资料',team:'团队进展',ai:'个人 AI',settings:'项目设置'}
const teamSpace=()=>config.real&&s.custom
const member=id=>s.members.find(m=>m.id===id)
const user=id=>esc(member(id)?.name||'团队')
const memberTint=id=>Array.from(id).reduce((a,c)=>a+c.codePointAt(0),0)%5
const avatar=id=>s.custom?`<span class="av letter tint-${memberTint(id)}" aria-hidden="true">${esc(Array.from(member(id)?.name||'我')[0])}</span>`:av(['ding','yi','jia','bing'].indexOf(id),34).replace(/aria-label="[^"]*"/,'aria-hidden="true"')
const ver=i=>[i.version,i.build?'#'+i.build:''].map(esc).join(' ')
const tag=i=>`<span class="fileicon ${i}">${icon(i,21)}</span>`
const opt=(o,v)=>Object.entries(o).map(([k,n])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`).join('')
const recipients=()=>Object.fromEntries(s.members.filter(m=>m.id!==s.me&&!m.left).map(m=>[m.id,m.name+' · '+m.role]))
const field=(label,name,val='',placeholder='',optional=false)=>`<label>${esc(label)}<input name="${name}" value="${esc(val)}" placeholder="${esc(placeholder)}" ${optional?'':'required'}></label>`
const area=(label,name,val='',placeholder='',optional=false)=>`<label>${esc(label)}<textarea aria-label="${esc(label)}" name="${name}" placeholder="${esc(placeholder)}" ${optional?'':'required'}>${esc(val)}</textarea></label>`
const select=(label,name,o,v)=>`<label>${esc(label)}<select aria-label="${esc(label)}" name="${name}" required>${opt(o,v)}</select></label>`
const submit=(caption,style='primary')=>`<button type="submit" class="${style}">${caption}</button>`
const foot=(caption,other=btn('取消','close'))=>`<footer>${other}${submit(caption)}</footer>`
let inFlight=false,booted=false,modelRequest=null
let config,s,page='home',busy=false,timer,blob,stale=false,watcher=null,shareInput=null
const headers=()=>({'X-Project':projectId,'Content-Type':'application/json','X-Demo-User':sessionStorage.demoUser||'ding',
  'Authorization':'Bearer '+(sessionStorage.access||'')})
async function request(path,options){
  let res
  try {res=await fetch(path,options)}
  catch(e){if(e.name==='AbortError')throw e;throw Error('连接失败，请检查网络或同知服务后重试')}
  return res
}
async function readJSON(res){
  try{return await res.json()}
  catch{throw Error('服务返回了无法读取的内容，请稍后重试')}
}
async function api(path='/api/data',body,signal) {
  const res=await request(path,{method:body?'POST':'GET',headers:headers(),body:body?JSON.stringify(body):undefined,signal})
  if(res.status===401){
    watcher=null;stale=false;s=null;epoch++;close();clearNotice()
    if(config?.real){if(config.local)accessScreen();else signIn();throw Error('登录已过期，请重新登录')}
    showLogin();throw Error('请核对访问码')
  }
  const data=await readJSON(res)
  if(!res.ok){
    if(res.status===409 && path==='/api/data')stale=true
    throw Object.assign(Error(data.error||'操作失败，请稍后重试'),{status:res.status})
  }
  return data
}
function clearNotice(){
  clearTimeout(timer)
  $('#toast').textContent=''
}
function notice(text){
  const box=modal.open?$('#error'):$('#toast')
  box.classList.remove('failure')
  box.textContent=text
  clearTimeout(timer)
  timer=setTimeout(()=>{box.textContent=''},3600)
}
function warn(e){
  if(e.name==='AbortError')return
  const error=modal.open?$('#error'):$('.gate [role=alert]')||$('#page-error')
  if(!error)return notice(e.message)
  clearNotice()
  error.classList.add('failure')
  error.textContent=e.message||'操作失败，请检查连接后重试'
  if(!modal.open&&error.id==='page-error'){
    error.insertAdjacentHTML('beforeend',btn('关闭提示','dismiss','plain','close'))
  }
  if(stale&&s){
    const editable=['add','need','edit'].includes(modal.querySelector('form')?.dataset.do)
    error.insertAdjacentHTML('beforeend',btn(editable?'更新并保留草稿':'查看最新状态','reconcile','outline','sync'))
  }
  error.scrollIntoView({block:'nearest'})
}
function spinner(label){
  return `<span class="spin" aria-hidden="true"></span>${esc(label)}`
}
function loading(label){
  app.innerHTML=`<div class="loading" role="status">${brand()}<p>${spinner(label)}</p></div>`
}
function unavailable(e){
  app.innerHTML=`<main class="loading">${brand()}<h1>暂时无法打开工作空间</h1><p role="alert">${esc(e.message)}</p>${btn('重新连接','retry','primary','sync')}</main>`
}
// The server is authoritative. Never repeat a failed write on behalf of a member.
async function runCommand(button,work){
  if(inFlight)return
  inFlight=true
  const error=modal.open?$('#error'):$('.gate [role=alert]')||$('#page-error')
  if(error)error.replaceChildren()
  if(button){
    button.disabled=true
    button.setAttribute('aria-busy','true')
  }
  try{await work()}
  catch(e){warn(e)}
  finally{
    if(button){button.disabled=false;button.removeAttribute('aria-busy')}
    inFlight=false
  }
}
function close(){
  modelRequest?.abort()
  modal.close()
  modal.innerHTML=''
  if(blob) URL.revokeObjectURL(blob)
  shareInput=null
}
function popup(title,body,submitAction='') {
  modal.innerHTML=`<div class="spread dialog-head"><h2 id="modal-title">${esc(title)}</h2><button aria-label="关闭" data-act="close" class="plain">${icon('close')}</button></div>
    <div id="error" role="alert"></div><form data-do="${submitAction}">${body}</form>`
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}
modal.addEventListener('cancel',e=>{
  e.preventDefault()
  if(modelRequest)close()
  else if(!busy&&!inFlight)action('close').catch(warn)
})
async function change(action,msg='',goto=page){
  if(busy) throw Error('正在更新，请稍候')
  epoch++;busy=true
  try {
    s=await api('/api/data',{revision:s.revision,action})
    stale=false
    close()
    page=goto
    paint()
    if(['add','edit','review','answer','decide'].includes(action.type))window.scrollTo(0,0)
    if(msg) notice(msg)
  } catch(e){
    if(config.real&&e.status===404)await lobby()
    throw e
  } finally {busy=false}
}
function showLogin(){
  s=null
  close()
  app.innerHTML=entry(`<h2>加入同知</h2><p>请输入项目负责人单独发给你的访问码。</p>
    <form data-do="login"><label>个人访问码<input type="password" name="code" required autocomplete="off"></label>${submit('进入项目')}</form>`)
}
async function load(reset=false){
  const request=++epoch
  const data=await api().catch(async err=>{
    if(request===epoch&&config.real&&err.status===404){await lobby();return notice(err.message)}
    throw err
  })
  if(request!==epoch)return
  if(!reset&&stale)return
  if(!reset&&s?.revision===data.revision){
    // Refresh the read-only overview without displacing drafts, focus or a dialog.
    if(teamSpace()&&JSON.stringify(s.progress)!==JSON.stringify(data.progress)){
      s.progress=data.progress
      const board=app.querySelector('.team-progress'),summary=app.querySelector('.team-link p')
      if(board)board.outerHTML=progressPanel()
      if(summary)summary.textContent=progressSummary()
      const overview=app.querySelector('.focus .team-overview')
      if(overview)overview.textContent=teamOverview(nextStep(s).gap)
    }
    return
  }
  if(!reset && (modal.open||page==='ai'||page==='settings'||document.activeElement.matches('input,textarea,select'))){
    stale=true
    if(!modal.open)warn(Error('项目有更新，查看最新状态会保留正在编辑的内容'))
    return
  }
  if(!busy)replaceSnapshot(data)
}
// Keep only this tab's unsaved text. Never store personal AI input in localStorage.
function replaceSnapshot(data){
  const changes=[]
  const previousSource=$('.candidate-source')?.firstChild?.textContent
  const term=$('#search')?.value
  const old=s
  if(s&&s.me===data.me){
    // A draft question and its explicit type must survive refresh as a pair.
    const fields=app.querySelector('form[data-do=project]')?.elements
    const questionChanged=fields&&(fields.question.value!==fields.question.defaultValue||
      fields.questionKind.checked!==fields.questionKind.defaultChecked)
    for(const el of app.querySelectorAll('form[data-do] [name]:not(:disabled)')){
      const changed=el.tagName==='SELECT' ? el.value!=='' : el.type==='checkbox' ? el.checked!==el.defaultChecked : el.value!==el.defaultValue
      if(changed||(questionChanged&&['question','questionKind'].includes(el.name))){
        changes.push({form:el.form.dataset.do,name:el.name,value:el.type==='checkbox'?el.checked:el.value})
      }
    }
  }
  s=data;stale=false;paint()
  if(previousSource&&$('.candidate-source')&&changes.some(c=>c.name==='content'))$('.candidate-source').textContent=previousSource
  if(term&&$('#search')){$('#search').value=term;$('#results').innerHTML=results(term)}
  const conflicts=[]
  for(const change of changes){
    const box=app.querySelector('form[data-do="'+change.form+'"]')?.elements.namedItem(change.name)
    if(!box)continue
    if(change.form==='answer'&&['question','questionKind','rule','version'].some(k=>old.project[k]!==s.project[k]))continue
    if(change.form==='project'&&old.project[change.name]!==s.project[change.name]){
      const value=change.name==='questionKind'?(s.project.questionKind==='timing'?'名额例题':'手写问题'):s.project[change.name]
      conflicts.push('「'+box.closest('label').textContent.trim()+'」的最新值为 '+String(value||'空'))
    }
    if(box.type==='checkbox')box.checked=change.value
    else box.value=change.value
  }
  if(conflicts.length)warn(Error('保留了草稿，请比对后再保存。'+conflicts.join('。')))
}
async function reconcile(){
  const form=modal.querySelector('form')
  if(!form||!['need','add','edit'].includes(form.dataset.do)){
    close();await load(true)
    return
  }
  const data=await api()
  if(data.me!==s.me)throw Error('身份已变化，请重新打开项目')
  if(form.dataset.do==='edit'){
    const id=form.elements.id.value
    const next=data.items.find(i=>i.id===id)
    const old=s.items.find(i=>i.id===id)
    if(!next || old.content!==next.content || old.to!==next.to){
      throw Error('原稿或共享范围已变化。请复制你的草稿，关闭后核对最新原稿。')
    }
  }
  if(form.elements.replyId&&!data.items.some(i=>i.id===form.elements.replyId.value&&i.request?.open)){
    throw Error('原请求已撤回或失效，不能继续交付。请先保留你的草稿。')
  }
  replaceSnapshot(data)
  if(form.elements.to&&!form.elements.replyId){
    const selected=form.elements.to.value
    const options=ranges()
    form.elements.to.innerHTML=opt(options,Object.hasOwn(options,selected)?selected:'private')
    if(!Object.hasOwn(options,selected))form.elements.to.value=''
    updateScope(form)
  }
  notice('已保留草稿。当前项目为 '+s.project.version+'，请核对后再提交。')
}
const activeMembers=()=>s.members.filter(m=>!m.left)
const hasPeers=()=>activeMembers().length>1
const scope=i=>i.to==='private'?'仅自己':i.to==='all'?'项目全员':i.to===s.me?'仅发给你':'定向给 '+user(i.to)
const ranges=()=>({...s.custom?{private:'仅自己'}:{},all:'全体项目成员',...recipients()})
const localKey=kind=>'ck:'+kind+':'+(config.accountKey||'demo')
const identity=()=>sessionStorage.getItem(localKey('nick'))||config.display||''
function ruleExcerpt(source,line,rule,reference){
  return `<span class="excerpt"><span><small>${source}</small><b>「${esc(line)}」</b></span><span><i>，</i><small>${rule}</small><b>「${esc(reference)}」</b><i>。</i></span></span>`
}
function entry(body){
  return `<main class="entry">
    <section class="welcome">
      ${brand()}
      <div class="pitch">
        <h1>同一条规则，<br>队友理解一样吗？</h1>
        <p>对照项目规则和团队资料，在联调或答辩前发现分歧。</p>
        <div class="preview">
          <div class="spread">${I('file',17)}<strong>答辩讲解稿</strong><small>核对示例</small></div>
          ${ruleExcerpt('讲解稿原文','提交即占位','项目规则','审核通过才占位')}
        </div>
      </div>
    </section>
    <section class="gate"><div>${body}<div role="alert"></div></div></section>
  </main>`
}
function accessScreen(register=false){
  app.innerHTML=entry(`<h2>${register?'创建本机账号':'登录工作空间'}</h2>
    <p>${sessionStorage.getItem('ck:join')?'你有一份项目邀请。登录或注册后，确认姓名和分工即可加入。':register?'注册后可以创建项目，或加入队友的项目。':'继续你的课程作业、项目开发或竞赛协作。'}</p>
    <form data-do="auth"><input type="hidden" name="kind" value="${register?'register':'login'}">
    <label>用户名<input autocomplete="username" name="name" required maxlength="20" placeholder="输入用户名"></label>
    <label>密码<input type="password" autocomplete="${register?'new-password':'current-password'}" name="password" minlength="8" required placeholder="至少 8 位"></label>
    ${submit(register?'注册并进入':'登录')}${btn(register?'已有账号，去登录':'第一次使用，注册账号',register?'signin':'signup','plain')}</form>
    <small class="storage">${icon('lock',15)} 项目和文件保存在运行同知的服务器上。</small>`)
}
async function lobby(){
  epoch++;watcher=null;stale=false;close();clearNotice();s=null
  document.title='工作空间 · 同知 CoKnow'
  loading('正在读取项目')
  let projects
  try{projects=await api('/api/projects')}
  catch(e){if(e.status!==401&&!$('.gate'))unavailable(e);throw e}
  const latest=projects.findIndex(p=>p.id===localStorage.getItem(localKey('recent')))
  if(latest>0)projects.unshift(projects.splice(latest,1)[0])
  localStorage.removeItem(localKey('active'))
  const first=projects.length===0
  const projectList=projects.map(p=>`<button data-act="choose" data-key="${esc(p.id)}">
    <span class="tile">${I('cube',22)}</span><span class="grow"><strong>${esc(p.name)}</strong>
    <small>${esc(p.goal||'尚未设置交付目标')}</small></span><small>${p.mine?'我创建的':'我加入的'}</small>${I('right',15)}</button>`).join('')
  app.innerHTML=`<div class="shell front"><aside>
    ${brand()}
    <div class="space-name">${icon('home',17)} 工作空间</div>
    <div class="shelf">${projects.map(p=>btn(p.name,'choose','plain','folder',p.id)).join('')||'<small>创建或加入的项目会出现在这里</small>'}</div>
    <div class="side-end">${config.display?`<div class="mode">${I('lock',15)} ${esc(config.display)}</div>`:''}
    ${config.local?btn('退出账号','signout','plain','swap'):''}</div>
    </aside>
    <div class="main"><header><b>我的项目</b><div class="actions">${first?actIcon('reset','lobby','刷新项目列表'):btn('加入项目','join','outline','link')+btn('新建项目','new','primary','plus')}</div></header>
    <main><div id="page-error" role="alert"></div>
    <section class="scene">
      <div class="lead"><div class="eyeline">${I(first?'team':'clock')} ${first?'工作空间':'最近打开'}</div>
      <h1>${first?'创建或加入项目':esc(projects[0].name)}</h1>
      <p>${first?'创建项目来核对资料、交接材料。已有邀请码可以直接加入。':esc(projects[0].goal||'继续核对资料，处理团队交接。')}</p>
      <div class="actions">${first?btn('开始创建','new','primary','plus')+btn('加入项目','join','outline','link'):btn('打开最近项目','choose','primary','arrow',projects[0].id)}</div></div>
    </section>
    ${first?'':`<div class="spread"><h2>项目列表 <small>${projects.length} 个</small></h2>${actIcon('reset','lobby','刷新项目列表')}</div>
    <div class="projectlist">${projectList}</div>`}
    <section class="try-example">
      <span class="tile">${I('play',18)}</span><div class="grow"><h2>示例项目 · 校园活动报名系统</h2>
      <p>核对讲解稿里的名额规则，验收队友的截图和录屏。示例数据单独保存。</p></div>
      ${btn('先看示例','choose','outline','', 'default')}
    </section>
    </main></div></div>`
}
function joinProject(code=''){
  popup('加入项目',field('项目邀请码','code',code,'粘贴邀请码或邀请链接')+
    field('我的显示名','displayName',identity(),'队友看到的名字')+
    field('负责内容','role','','例如，界面设计',true)+
    '<small>加入后能看到共享资料和发给你的内容。仅自己可见的资料会保留在各自账户。</small>'+foot('确认加入'),'join')
}
function manage(){
  const leader=teamSpace()&&s.me==='jia'
  popup('项目成员',`<div>${activeMembers().map(m=>`<div class="person">${avatar(m.id)} <span>${esc(m.name)}${m.id===s.me?'（我）':''}</span><small>${esc(m.role)}</small>${leader&&m.id!=='jia'?btn('移除','kickcheck','plain','',m.id):''}</div>`).join('')}</div>
  ${leader?btn('邀请成员','invite','primary','link'):teamSpace()?'<small>项目负责人可以邀请新成员。</small>':'<small>旧版示例不支持真实邀请，请使用账号工作空间。</small>'}`)
}
function invitePanel(){
  const active=s.invite&&s.invite.expires>Date.now()
  const instructions=config.local?(config.shared?'队友需要在同一站点登录。':'本机地址仅在这台电脑可用。用另一个浏览器或隐私窗口登录队友账号。'):'先在站点共享设置中允许队友访问，再将邀请发给对方。'
  popup('邀请队友',`<h3>${esc(s.project.name)}</h3>
    <p>${instructions}每个邀请码限一人使用，24 小时内有效。</p>
    ${active?`<label>项目邀请码<input id="invite" readonly value="${esc(s.invite.code)}"></label>
      <small>有效至 ${new Date(s.invite.expires).toLocaleString('zh-CN')}，请单独发给队友。</small>
      <footer>${btn('撤销邀请','abortinvite','plain')}${btn('复制邀请码','copycode','outline')}${btn('复制邀请链接','copyurl','primary')}</footer>`:
      btn('生成邀请码','makeinvite','primary','link')}`)
}
function progressSummary(){
  return s.progress.length?s.progress.filter(e=>e.status==='accepted').length+' / '+s.progress.length+' 项公开交接已确认':
    '还没有公开的交接。共享标题和状态，让队友知道进度。'
}
function progressPanel(){
  const list=s.progress
  const done=list.filter(e=>e.status==='accepted').length
  const states={waiting:'等材料',review:'待验收',accepted:'已确认'}
  return `<section class="team-progress">
    <div class="spread"><h2>已共享的交接</h2><span class="build">${ver(s.project)}</span></div>
    ${list.length?`<div class="progress-head"><strong>${done} / ${list.length} 已确认</strong>
      <progress aria-label="已共享交接中的确认数" value="${done}" max="${list.length}"></progress></div>
      ${list.map(e=>`<div class="progress-row">${avatar(e.owner)}
        <div class="grow"><strong>${esc(e.title)}</strong><small>${user(e.owner)} · ${esc(member(e.owner).role)}</small></div>
        <span class="status ${e.status}">${states[e.status]}</span>
        ${e.owner===s.me?btn('管理','progress-edit','plain','',s.tasks.findIndex(n=>n.sharedAs===e.title)):''}</div>`).join('')}`:
      '<p class="empty">还没有公开的交接。成员可在交接台为自己的需求选择「共享进展」。</p>'}
    <small class="privacy-line">${I('lock',15)} 只统计主动共享的交接。原件和备注仍按原权限可见。</small>
  </section>`
}
function teamPage(){
  const publicItems=s.items.filter(i=>i.to==='all'&&!i.personal&&!i.request&&i.version===s.project.version)
  return title('了解队友负责什么，哪些材料已经可以用。')+`<div class="grid team-page">
    ${progressPanel()}
    <section class="panel team-library"><div class="spread"><h2>本版全员资料 <small>${publicItems.length} 份</small></h2>
      ${btn('查看资料库','nav','plain','folder','folder')}</div>
      ${publicItems.slice(-5).reverse().map(fileRow).join('')||'<p>还没有全员可见的资料。定向分享不会显示在这里。</p>'}</section>
    <section class="panel rail team-directory">
      <div class="spread"><h2>项目成员 <small>${activeMembers().length} 人</small></h2>${btn('管理成员','members','plain','team')}</div>
      ${activeMembers().map(m=>`<div class="member-row">${avatar(m.id)}
        <div class="grow"><strong>${esc(m.name)}${m.id===s.me?'（我）':''}</strong>
          <small>${esc(m.role)}</small></div>
        ${m.id===s.me?btn('编辑资料','nav','plain','','settings'):
          `<button type="button" class="plain" data-act="direct-add" data-key="${esc(m.id)}" aria-label="发给${esc(m.name)}">${I('link',16)} 发资料</button>`}</div>`).join('')}
      ${s.me==='jia'?btn('邀请成员','invite','outline','plus'):''}
    </section>
  </div>`
}
function progressEditor(n){
  popup('共享交接进展',`<p>仅发布下方标题、你的名字和交接状态。整个项目都能看到，包括之后加入的队友。</p>
    ${field('公开标题','title',n.sharedAs||'','用不含私人信息的标题，如「答辩配图」')}
    <small>状态随这项交接变化。不会公开匹配关键词、原文、文件和备注。停止共享后将从团队进展移除。</small>
    <input type="hidden" name="id" value="${esc(n.id)}">
    ${foot(n.sharedAs?'保存公开标题':'确认共享进展',n.sharedAs?btn('停止共享','unpublish','plain','undo',s.tasks.indexOf(n)):btn('取消','close'))}`,'publish')
  modal.querySelector('[name=title]').maxLength=80
}
const awaitingReply=i=>i.delivery==='open'||i.delivery==='more'
const sentFor=n=>s.items.filter(i=>i.owner===s.me&&i.request?.task===n.id&&i.delivery!=='closed')
function deliveryInfo(i){
  if(!i.request)return ''
  const states={open:'等待回复',more:'已请求补充',delivered:'已交付',closed:'版本或成员已变化，请求已结束',declined:'暂时无法提供'}
  return `<small>${states[i.delivery]}${i.declined?.reason?' · '+esc(i.declined.reason):''}</small>`
}
function replyActions(i,primary=false){
  if(i.to!==s.me||!awaitingReply(i))return ''
  const buttons=btn(i.delivery==='more'?'补交材料':'回复并交付','reply',primary?'primary':'outline','',i.id)
    +(i.delivery==='open'&&s.custom?btn('暂时无法提供','decline','plain','',i.id):'')
  return primary?buttons:`<div class="actions">${buttons}</div>`
}
function requestedText(i){
  return i.supplement?'补充要求 · '+esc(i.supplement):esc(i.content)
}
function outgoing(n){
  return s.items.find(i=>i.owner===s.me&&i.request?.open&&i.request.task===n.id)
}
function assigned(){
  const replies=new Map(s.items.filter(i=>i.replyId).map(i=>[i.replyId,i]))
  const shared=new Map(s.feedback.filter(r=>r.requestId).map(r=>[r.item,r]))
  return s.items.filter(i=>i.to===s.me&&i.request?.open).map(req=>{
    const reply=replies.get(req.id), feedback=shared.get(reply?.id)
    const action=awaitingReply(req)
    return {req,reply,feedback,action}
  }).reverse().sort((a,b)=>Number(b.action)-Number(a.action))
}
function requests(rows){
  if(!rows.length)return ''
  const count=rows.filter(row=>row.action).length
  return `<section class="panel inbox" aria-label="我负责的交付">
    <div class="spread"><h2>我负责的交付 <small>${count?'待处理 '+count+' 项':'暂无待办'}</small></h2>
      <span class="private-mark">${I('lock',14)} 仅双方可见</span></div>
    ${rows.map(({req,reply,feedback,action})=>`<article class="delivery">
      <div class="line">${avatar(req.owner)}<div class="grow"><strong>${esc(req.purpose||req.title)}</strong>
        <small>${user(req.owner)} 需要${kinds[req.request.kind]} · ${ver(req)}</small></div>
        <span class="status ${feedback?.result||(!reply?'waiting':'')}">${feedback?status[feedback.result]:reply?'已交付':'待交付'}</span></div>
      ${action?`<p>${esc(req.content)}</p>`:''}
      ${reply?fileRow(reply):''}
      ${feedback?.reason?`<blockquote>${esc(feedback.reason)}</blockquote>`:''}
      <div class="delivery-tools">${btn('查看进度','progress','plain','clock',req.id)}${replyActions(req)}</div>
    </article>`).join('')}
  </section>`
}
function progress(req){
  const mine=req.owner===s.me
  const task=mine?s.tasks.find(n=>n.id===req.request.task):null
  const reply=s.items.findLast(i=>i.replyId===req.id)
  const result=mine?task?.previous:s.feedback.findLast(r=>r.requestId===req.id&&r.item===reply?.id)
  const review=reply&&result?.item===reply.id?result:null
  const person=mine?req.to:req.owner
  const stamp=at=>new Date(at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
  const step=(done,title,detail,time)=>`<li class="${done?'complete':''}"><div><strong>${title}</strong>
    ${time?`<small>${stamp(time)}</small>`:''}</div><p>${detail}</p></li>`
  const canReview=task&&reply&&task.candidate?.id===reply.id
  const last=review?status[mine&&task.status==='recheck'?'recheck':review.result]:mine?'等你验收':'暂无共享反馈'
  popup('交接进度',`<div class="line">${avatar(person)}<div class="grow"><strong>${esc(req.purpose||req.title)}</strong>
    <small>${mine?'发给':'来自'} ${user(person)} · ${kinds[req.request.kind]} · ${ver(req)}</small></div></div>
    <ol class="handoff-trail">
      ${step(true,'请求已发出',esc(req.content),req.created)}
      ${step(!!reply,reply?'材料已交付':'等待交付',reply?esc(reply.title):mine?'等待 '+user(person)+' 回复':'请按请求提交资料',reply?.created)}
      ${step(!!review,reply?last:'验收反馈',review?esc(review.reason||'未填写备注')+(mine?(review.notify?' · 已分享给队友':' · 仅自己可见'):''):
        mine?'判断和备注默认仅自己可见。':'对方主动分享后，判断和备注会显示在这里。',review?.at)}
    </ol>
    ${mine&&req.delivery==='more'?'<p>对方仍会看到补交要求。只有主动分享新的验收判断或撤回请求，才会停止这条提醒。</p>':''}
    <footer>${mine?btn('撤回请求','remove','plain','',req.id):''}
      ${reply?btn('查看原件','file','outline','file',reply.id):''}
      ${canReview?btn('查看验收','review','primary','',s.tasks.indexOf(task)):''}
      ${!mine&&req.request.open&&review?.result!=='accepted'?btn(reply?'补交材料':'回复并交付','reply','primary','',req.id):''}
    </footer>`)
}
function handoffSource(n){
  if(n.status==='accepted'&&outgoing(n)?.delivery==='more')return '你已确认，对方仍会看到补交要求'
  if(n.candidate)return avatar(n.candidate.owner)+user(n.candidate.owner)+' · '+ver(n.candidate)
  const sent=sentFor(n),waiting=sent.filter(awaitingReply)
  if(waiting.length)return I('clock',15)+' 等待 '+waiting.map(i=>user(i.to)).join('、')+' 回复'
  const last=sent.at(-1)
  if(last?.declined)return user(last.to)+' 暂时无法提供'
  return I('clock',15)+' 等待匹配'+kinds[n.kind]
}
function visibility(i){
  popup('调整可见范围',`<div class="quote">${esc(i.title)}</div><input type="hidden" name="id" value="${i.id}">${select('谁可以查看','to',ranges(),i.to)}<small>全体成员包含之后加入的队友。已经下载的副本无法收回。</small>${foot('保存范围')}`,'visibility')
}
function exportText(i){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([i.content],{type:'text/plain;charset=utf-8'}))
  link.download=i.title.replace(/\.(docx|md|txt)$/i,'')+'.txt'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
function addPersonalNote(){
  const content=$('[name=content]').value.trim()
  if(!content)throw Error('请先填写或提取一段内容')
  return change({type:'add',item:{kind:'note',title:content.slice(0,24),content,to:'private',version:s.project.version,build:s.project.build}},'摘录已保存，仅自己可见','folder')
}
function signIn(){
  app.innerHTML=entry('<h2>登录同知</h2><p>登录后可以创建或加入项目。</p><a class="primary" target="_top" href="/signin-with-chatgpt?return_to=/">使用 ChatGPT 登录</a>')
}
let projectId=localStorage.getItem('coknow:project')||'default', filter='all',epoch=0
const actIcon=(name,key,label)=>`<button class="plain" title="${label}" aria-label="${label}" data-act="${key}">${I(name,19)}</button>`
function paint(){
  const me=member(s.me), p=s.project
  document.title=links[page]+' · '+p.name+' · 同知'
  const project=`<button class="pick" data-act="projects" aria-label="${config.real||s.demo?'切换项目':'项目成员'}" title="${esc(p.name)}">
    <span class="tile">${I('cube',21)}</span><span>${esc(p.name)}</span>${I('down',16)}</button>`
  const quick=s.items.slice(-4).reverse()
  app.innerHTML=`<div class="shell"><aside>
    ${brand()}
    <div class="space-name">${config.real?btn('工作空间','lobby','plain','home'):'<span>工作空间</span>'}${s.demo||config.real?actIcon('plus','new','新建项目'):''}</div>
    ${project}
    <nav aria-label="项目导航">${Object.entries(links).filter(([key])=>key!=='team'||teamSpace()).map(([key,label])=>`<button type="button" data-act="nav" data-key="${key}" ${page===key?'aria-current="page"':''}>${icon(key==='home'?'inbox':key)}${label}</button>`).join('')}</nav>
    <div class="quick"><div class="space-name"><span>最近资料</span></div>
      ${quick.map(i=>`<button data-act="file" data-key="${esc(i.id)}">${icon(i.kind,17)}<span>${esc(i.title)}</span></button>`).join('')||'<small>添加的资料会出现在这里</small>'}
    </div>
    <div class="side-end">
      <div class="mode">${I('lock',15)}${s.demo?'仅供体验 · 示例项目':s.custom?activeMembers().length+' 名项目成员':'小组试用 · 独立身份'}</div>
      ${s.demo?s.custom?'':btn('重置演示','reset','plain','reset'):config.real?'':btn('退出项目','logout','plain','swap')}
      <div class="account">${avatar(s.me)}<div><strong>${user(s.me)}</strong><small>${esc(me.role)}</small></div>
      ${s.demo?actIcon('switch','switch','切换成员'):config.local?actIcon('switch','signout','退出账号'):''}</div>
    </div></aside>
    <div class="main"><header><div class="crumb"><span>${esc(p.name)}</span> ${I('right',15)} <b>${links[page]}</b></div>
      <div class="actions"><button class="plain finder" data-act="find" aria-label="全局搜索">${I('search',18)}<span>搜索资料</span><kbd>Ctrl K</kbd></button>
        ${teamSpace()&&s.me==='jia'?btn('邀请队友','invite','outline invite-btn','link'):''}<button class="faces" data-act="members" aria-label="查看成员">${activeMembers().slice(0,4).map(m=>avatar(m.id)).join('')}</button>
        <button class="plain" title="刷新项目" aria-label="刷新项目" data-act="refresh">${icon('sync',18)}</button>
        ${btn('添加资料','add',page==='home'&&s.custom&&!s.tasks.length&&!s.items.length?'outline':'primary','plus')}
      </div></header>
      <main><div id="page-error" role="alert"></div>${({home:dashboard,folder:library,team:teamPage,ai:privateAI,settings})[page]()}</main>
    </div></div>`
}
function title(sub,side=''){
  return `<div class="spread intro"><div><h1>${links[page]}</h1><p>${esc(sub)}</p></div>${side}</div>`
}
function teamOverview(gap){
  const role=member(s.me).role
  const info=gap?member(gap.owner).name+' 的「'+gap.title+'」'+(gap.status==='waiting'?'还缺材料':'待验收')+'。':''
  return '你的分工是'+role+'。'+info+progressSummary()
}
function recommendation(incoming,step){
  const {kind,req,task,conflict:c}=step
  if(kind==='answer')return ['请独立作答',esc(s.project.question),btn('回答问题','focus-answer','primary')]
  if(kind==='decide')return ['全员已作答','对照大家的判断后，由你确认项目规则。',s.ballot.timing?
    btn('核对并定案','decide-preview','primary'):btn('确认项目规则','nav','primary','','settings')]
  if(kind==='waitingAnswers'||kind==='waitingDecision')return [
    kind==='waitingAnswers'?'你已作答，等待其他成员':'全员已作答，等待负责人定案',
    kind==='waitingAnswers'?'全员提交后才能互看回答。':'可以对照回答，规则由负责人确认。',
    btn('查看核对情况','focus-answer','outline')]
  if(kind==='outstanding')return ['你已确认，对方仍会看到补交要求',
    '你只私下确认了「'+esc(task.title)+'」。若无需补交，请勾选发送并再次确认够用。',btn('查看验收','review','primary','',s.tasks.indexOf(task))]
  if(kind==='disputed'||c?.disputed)return ['实测记录相互矛盾，待核实',esc(testSummary(s)),btn('核对记录','why','primary','info')]
  if(kind==='reply')return [user(req.owner)+(req.delivery==='more'?' 希望你补充':' 需要你提供')+kinds[req.request.kind],
    requestedText(req),replyActions(req,true),req]
  if(kind==='start')return ['添加资料或提出需求',
    '添加资料，默认仅自己可见。也可以先写下需要队友提供的材料。',
    btn('添加第一份资料','add','primary','plus')+btn('新增需求','need','outline','inbox')]
  if(kind==='supply')return ['还缺一份'+kinds[task.kind],esc(task.title)+' 需要「'+esc(task.query)+'」。可以自己添加，也可以邀请队友一起完成。',btn('补充材料','supply','primary','',s.tasks.indexOf(task))]
  if(c) {
    if(c.kind==='test')return ['测试结果和规则对不上','同一版本的实测记录与名额规则不一致。先核对原始记录。',btn('查看实测记录','file','primary','',c.item.id)]
    if(!canEditConflict(c))return [esc(conflictName(c)),
      user(c.item.owner)+' 的「'+esc(c.item.title)+'」写着「'+esc(c.line)+'」，规则写着「'+esc(c.expected||c.reference)+'」。请核实原件和用途。',
      btn('对照原文','why','primary','info')]
    const fact=c.kind==='fact'
    return [esc(conflictName(c)),
      fact?ruleExcerpt('讲解稿写着',c.line,'项目规则写着',c.expected):
        ruleExcerpt('你写的是',c.line.replace(/^.*[：:]/,''),'规则是',c.reference.replace(/^提交只代表申请，|。$/g,'')),
      btn('核对旁白','script','primary','',c.item.id)]
  }
  if(kind==='discussion')return ['名额在哪一步扣减？','两份材料分别写着提交即占位和获批才占位。先核对同一情境下的结果。',
    btn('查看两种说法','why','primary','info')]
  if(kind==='review'){
    const n=task,i=s.tasks.indexOf(n)
    if(n.status==='recheck'&&n.previous?.item!==n.candidate.id)
      return ['队友交付了新材料','请重新验收「'+esc(n.candidate.title)+'」。',btn('重新核对','review','primary','',i)]
    if(n.status==='recheck')return ['交付条件有更新','请重新核对「'+esc(n.title)+'」使用的材料。',btn('重新核对','review','primary','',i)]
    return [n.status==='received'?'你收到了材料，还需要验看':'有一份'+kinds[n.kind]+'等你确认',
      user(n.candidate.owner)+' 的「'+esc(n.candidate.title)+'」匹配了「'+esc(n.title)+'」。请确认内容够不够用。',
      btn('查看匹配材料','review','primary','',i)]
  }
  if(kind==='need'){
    const n=task
    const sent=sentFor(n),open=sent.find(awaitingReply),last=sent.at(-1)
    if(s.startTaskId===n.id)return ['开场可以先录','「'+esc(n.title)+'」仍缺录屏。该讲解稿的开场已定，项目允许分段录制。',
      open?btn('查看交接进度','progress','primary','',open.id):btn('查看需求详情','detail','primary','',s.tasks.indexOf(n))]
    if(open)return ['等待 '+user(open.to)+(open.delivery==='more'?' 补交材料':' 交付'),
      '「'+esc(n.title)+'」等待回复，材料送达后会在这里显示。',btn('查看交接进度','progress','primary','',open.id)]
    if(n.status==='rejected'&&outgoing(n)?.id===n.candidate?.replyId&&n.candidate?.replyId)
      return ['补充意见仅自己可见','如需队友补交，请勾选分享，再选择「需要补充」。',btn('查看验收','review','primary','',s.tasks.indexOf(n))]
    if(last?.declined)return [user(last.to)+' 暂时无法提供材料',esc(last.declined.reason||'可以联系其他队友，或自己补充资料。'),
      btn('调整请求','detail','primary','',s.tasks.indexOf(n))]
    if(n.status==='rejected')return ['还有材料需要补充','「'+esc(n.title)+'」暂时不够用。可再发一条请求，也可以自己补充。',
      btn('查看需求详情','detail','primary','',s.tasks.indexOf(n))]
    return ['还有 '+step.count+' 项材料待补充',
      '「'+esc(n.title)+'」还缺'+esc(n.query)+kinds[n.kind]+'。可以把具体要求发给队友。',
      btn('预览材料请求','detail','primary','',s.tasks.indexOf(n))]
  }
  if(kind==='team'&&teamSpace()){
    const empty=!s.items.length&&!s.tasks.length
    const actions=empty?btn('添加第一份资料','add','outline','plus')+btn('新增需求','need','outline','inbox'):
      s.tasks.length?btn('回看交接记录','history','outline','clock'):''
    return [s.tasks.length?'本次交接已完成':'看看团队分工和进展',
      '<span class="team-overview">'+esc(teamOverview(step.gap))+'</span>',
      btn('查看分工与进展','nav','primary','team','team')+actions]
  }
  const sent=incoming[0]
  if(!s.tasks.length&&sent)return [sent.feedback?.result==='accepted'?'队友已确认材料':'材料已交付给 '+user(sent.req.owner),
    sent.feedback?'查看对方分享的判断和备注。':'队友分享验收反馈后，会显示在这里。',btn('查看交接进度','progress','primary','',sent.req.id)]
  if(s.tasks.length)return ['本次交接已完成','你已确认每一项材料都够用。交接记录可以随时回看。',btn('回看交接记录','history','primary','clock')]
  return [s.items.length?'需要哪些交接材料？':'从第一份讲解稿开始',
    s.items.length?'告诉我材料的用途和关键词，我会在当前版本里找合适的资料。':'导入讲解稿，或写下「答辩 PPT 需要登录页面截图」。我会提取需求并匹配资料。',
    s.items.length?btn('写下需求','need','primary','plus'):btn('导入讲解稿','draft','primary','script')]
}
function historyRows(){
  const {sources,matches,comparison,compared}=checkSummary(s)
  const found=s.conflicts.length
  const evidence=[
    ['file','本版资料',sources.length+' 份可见资料 · '+ver(s.project),'浏览资料','nav','folder'],
    [found||s.discussion?'alert':compared?'check':'clock',found?'发现 '+found+' 处差异':s.discussion?'占位时机待澄清':compared?'核对项目规则':'等待核对条件',esc(comparison),'查看规则依据','why',''],
    ['link','匹配交接材料',s.tasks.length?matches+' / '+s.tasks.length+' 项需求已匹配到候选资料':'暂时没有需要匹配的用途',s.tasks.length?'查看需求':'添加需求',s.tasks.length?'history':'need','']
  ]
  return evidence.map(([key,headline,summary,label,a,k])=>`<button class="step ${key}" data-act="${a}" data-key="${k}" title="${label}"><i>${I(key,16)}</i><span><strong>${headline}</strong><small>${summary}</small></span>${I('right',15)}</button>`).join('')
}
function historyList(){
  return s.tasks.map((n,i)=>`<div class="task"><div class="line">${tag(n.kind)}<div class="grow"><strong>${esc(n.title)}</strong><small>${esc(n.sourceLine||n.query)}</small></div><span class="status ${n.status}">${status[n.status]}</span></div><div class="taskfoot"><span>${n.previous&&n.previous.item===n.candidate?.id?esc(n.previous.reason||'已记录判断'):'等待你的确认'}</span>${btn('查看详情',n.candidate?'review':'detail','outline','',i)}</div></div>`).join('')||'<p>暂无需求。可以在交接台新增。</p>'
}
function materialLink(item,original=false){
  const title=esc(item.title),label=original?'打开原文':'打开资料'
  return `<button type="button" class="material" data-act="file" data-key="${esc(item.id)}" title="${title}" aria-label="${label} · ${title}">
    ${original?icon(item.kind,15):I('link',14)}<span>${title}</span></button>`
}
function taskActions(n,i){
  const sent=outgoing(n)
  const source=handoffSource(n)
  const file=n.candidate?materialLink(n.candidate):''
  const detail=sent?btn('查看进度','progress',n.candidate?'plain':'outline','',sent.id):''
  const review=n.candidate?btn(n.status==='accepted'?'查看确认':'核对'+kinds[n.kind],'review','outline','',i):''
  return `<div class="taskfoot"><div class="origin">${file}<span>${source}</span></div><div class="task-actions">${detail}${review}${!detail&&!review?btn('查看需求','detail','outline','',i):''}</div></div>`
}
function dashboard(){
  const p=s.project, pending=s.tasks.filter(n=>n.status!=='accepted')
  const waiting=pending.some(n=>n.kind==='video'&&!n.candidate)
  const step=nextStep(s)
  const attention=['conflict','discussion','disputed'].includes(step.kind)
  const incoming=assigned()
  const shown=new Set(incoming.map(row=>row.feedback))
  const feedback=s.feedback.filter(r=>!shown.has(r))
  const [head,sub,cta,featured]=recommendation(incoming,step)
  const done=s.tasks.length-pending.length
  const conflict=step.kind==='conflict'&&!step.conflict?.disputed?step.conflict:null
  const first=s.custom&&!s.items.length&&!s.tasks.length&&!s.ballot
  const shots=s.demo&&!s.custom&&waiting&&s.me==='ding'
  return `<div class="spread intro">
    <div class="greeting"><h1>交接台</h1><span>${esc(p.goal||p.name)}</span></div>
    <span class="build">${ver(p)} <i></i> ${s.demo?'示例项目':s.custom?activeMembers().length+' 人协作':'小组项目'}</span></div>
  <div class="grid board"><div class="stack">
    <section class="focus ${attention?'attention':featured?'inbox':''}" aria-label="当前建议">
      <div class="lead">
        ${featured?`<div class="eyeline">${I('link',16)} 定向请求 · ${esc(featured.purpose||featured.title)} · ${ver(featured)} ${btn('查看原请求','file','plain','',featured.id)}</div>`:''}
        ${attention?`<div class="eyeline">${I('alert',16)} 规则检测${conflict?'<span>/</span>'+materialLink(conflict.item,true):''}</div>`:''}
        <h2>${head}</h2><p>${sub}</p>
        <div class="actions">${cta}${first||featured?'':btn('查看依据','why','explain','info')}</div>
      </div>
    </section>
    ${s.ballot?questionBox():''}
    ${requests(incoming.filter(row=>row.req!==featured))}
    ${first?`<section class="first-guide"><h2>交接流程</h2>
      <ol>
        <li><strong>写明用途</strong><p>例如，在讲解稿中写下“答辩 PPT 需要登录截图”。</p></li>
        <li><strong>同知自动匹配</strong><p>按类型、关键词和版本查找已有和新收到的资料。</p></li>
        <li><strong>确认材料</strong><p>查看原件后确认是否够用，需要补充时可单独联系队友。</p></li>
      </ol></section>`:incoming.length&&!s.tasks.length?
      `<section class="panel spread"><h2>我的需求</h2>${btn('新增需求','need','outline','plus')}</section>`:
      `<section class="panel handoffs">
      <div class="spread"><h2>我的交接 <small>${s.tasks.length?`<progress aria-label="已确认" max="${s.tasks.length}" value="${done}"></progress>`:''}${done} / ${s.tasks.length} 已确认</small></h2>${btn('新增需求','need','plain','plus')}</div>
      <div class="seg">${[['all','全部'],['open','待处理'],['done','已确认']].map(([k,l])=>`<button data-act="filter" data-key="${k}" aria-pressed="${filter===k}">${l}</button>`).join('')}</div>
      ${s.tasks.map((n,i)=>filter==='all'||(filter==='done')===(n.status==='accepted')?`<div class="task">
        <div class="line">${tag(n.kind)}<div class="grow"><strong>${esc(n.title)}</strong><small>${esc(n.query)} · ${kinds[n.kind]}</small></div><span class="status ${n.status}">${n.status==='waiting'&&outgoing(n)?'已请求':status[n.status]}</span></div>
        ${taskActions(n,i)}
        ${teamSpace()?`<div class="task-options">${btn(n.sharedAs?'管理共享':'共享进展','progress-edit','plain',n.sharedAs?'team':'lock',i)}
          ${n.sharedAs?`<small>公开标题 · ${esc(n.sharedAs)}</small>`:''}
          ${n.candidate&&n.status!=='accepted'?btn('管理需求','detail','plain','',i):''}</div>`:''}
        </div>`:'').join('')||'<p class="empty">'+(s.tasks.length?'这个分类暂时没有交接项':'导入讲解稿或新增一条需求，开始匹配材料。')+'</p>'}
      ${shots&&filter!=='done'?`<div class="demo-line"><span>示例操作</span>${btn('模拟录屏到达','sample','plain','play')}</div>`:''}
    </section>`}
    ${feedback.length?`<section class="panel"><h2>队友的反馈</h2>${feedback.slice(-3).reverse().map(r=>`<div class="sent"><small>${user(r.owner)} · ${esc(s.items.find(i=>i.id===r.item).title)} · ${status[r.result]}</small><p>${esc(r.reason)}</p></div>`).join('')}</section>`:''}
    ${s.opportunity?`<section class="panel"><h2>提前准备录屏</h2><p>${user(s.opportunity.owner)} 计划测试审批流程，可以请对方顺手录下全过程。</p>${btn('查看计划','file','plain','',s.opportunity.id)}</section>`:''}
    </div><div class="stack rail">
    ${first&&teamSpace()?`<section class="panel team-start"><h2>${hasPeers()?'和队友一起交接':'项目成员'}</h2>
      <p>${hasPeers()?'可以指定一位队友接收资料。':'通过一次性邀请码加入项目。私人资料默认保留在你的账号中。'}</p>
      ${btn(hasPeers()?'查看项目成员':'邀请成员',hasPeers()?'members':'invite','outline','team')}</section>`:`<section class="panel worklog"><div class="spread"><h2>自动核对</h2>${btn('查看明细','why','plain','info')}</div><small class="engine">规则检测 · 不调用模型</small>${historyRows()}</section>`}
    ${teamSpace()&&!first?`<section class="panel team-link">
      <div class="spread"><h2>团队共享进展</h2>${btn('查看团队','nav','plain','team','team')}</div>
      <p>${progressSummary()}</p>
    </section>`:''}
    <section class="panel conditions"><div class="spread"><h2>交付条件</h2>${btn('查看设置','nav','plain','','settings')}</div>
      <small>${ver(p)}${p.split?' · 允许分段录制':''}</small>
      <p>${esc(p.rule||'负责人可在项目设置中填写需要核对的规则。')}</p>
      ${s.demo&&!s.custom?`<div class="rule-demo"><strong>最后一个名额给谁？</strong><p>甲先提交，乙先通过审核。</p>${btn('试一试两种规则','example','outline','swap')}</div>`:''}
    </section>
    </div></div>`
}
function fileRow(i){
  return `<button class="file-row" data-act="file" data-key="${esc(i.id)}">${tag(i.kind)}<span class="grow"><strong>${esc(i.title)}</strong><small>${user(i.owner)} · ${ver(i)}</small></span>
    <small class="scope">${I(i.to==='private'?'lock':i.to==='all'?'team':'link',15)}${scope(i)}</small>${icon('right',16)}</button>`
}
const timingQuestion='只剩 1 个名额，甲提交但还未获批。还有几个名额可分配？请写出 0、1 或条件不足的理由。'
function canEditConflict(c){
  return c.item.kind==='script'&&c.item.owner===s.me
}
function discussionProof(){
  if(!s.discussion)return ''
  const quotes=[s.discussion.submit,s.discussion.approval].map(e=>{
    const doc=s.items.find(item=>item.id===e.id)
    return `<div><small>${user(doc.owner)} · ${esc(doc.title)} · ${ver(doc)}</small>${esc(e.line)}</div>`
  }).join('')
  const draft=s.me==='jia'&&!s.project.question
  return `<section class="proof"><h3>占位时机待澄清</h3><div class="diff">${quotes}</div>
    <p>先核实两段话是否指同一次报名。相同条件下，可以用这道示例题区分两种做法。</p>
    <div class="quote">${timingQuestion}</div>
    ${draft?btn('带到设置核对','draft-question','outline')+'<small>只填入示例题，不附原文。保存前请确认要发给全体在组成员。</small>':
      '<small>这是一道固定例题。请负责人核实适用条件，已有规则与问题保持不变。</small>'}</section>`
}
function exampleQuestion(){
  popup('最后一个名额给谁？',`<p>虚构练习 · 两人都能排队，没有取消、过期或其他优先级。</p>
    <p>还剩 1 个名额。甲先提交，管理员先尝试批准乙。你觉得谁会得到名额？</p>
    <details class="more"><summary>对照两种做法</summary>
      <div class="diff"><div><small>提交即锁位</small>甲先占用，剩余 0 个，乙不能直接获批。</div>
      <div><small>审核通过才占位</small>甲提交后仍剩 1 个，乙先获批就能得到名额。</div></div>
      <p>若甲也先获批，两种做法都给甲。仅测这种顺序，无法区分规则。</p>
      <p>看同一份申请提交前、提交后和获批后的余量。审核通过才扣减时，应该是 1 → 1 → 0。只看“提交成功”不能判断。</p>
    </details><small>本次练习不记录答案，不改变项目规则。</small>
    <footer>${btn('回到交接台','close','primary')}</footer>`)
}
function answerList(){
  return Object.entries(s.answers).map(([id,v])=>`<p>${user(id)} · ${esc(v)}</p>`).join('')
}
function questionBox(){
  const content=s.ballot.complete?answerList()+'<small>请负责人根据讨论结果确认规则。</small>':
    s.ballot.canAnswer?`<form data-do="answer">${field('我的判断','answer')}${submit('提交判断')}</form>`:
    '<small>等对方独立回答后再对照。</small>'
  return `<section class="panel" id="ballot" tabindex="-1"><h2>独立核对</h2><p>${esc(s.project.question)}</p>${content}</section>`
}
function decisionPreview(){
  popup('核对并定案',`<p>${esc(s.project.question)}</p>${answerList()}
    <h3>保留已有规则</h3><div class="quote">${esc(s.project.rule||'暂无')}</div>
    ${select('追加占位规则','timing',{'':'请选择',approval:'审核通过才占位。',submit:'提交即占位。'},'')}
    <p>确认后将结束核对并清空本轮回答。相关讲解稿需原作者自行修改。</p>${foot('确认追加规则')}`,'decide')
}
function library(){
  return title('这里仅显示你有权查看的资料。',btn(watcher?'停止同步':'同步目录','watch','outline','sync'))+
    `<section class="panel library"><label class="search">${icon('search')}<input type="search" id="search" placeholder="搜索文件名、正文或分享人" aria-label="搜索资料"></label>
    <div id="results">${results('')}</div></section>`
}
function results(q){
  if(!s.items.length)return `<div class="empty"><h3>还没有可查看的资料</h3>
    <p>添加文件或文字后，可以在这里搜索、查看共享范围和撤回资料。</p>
    ${btn('添加第一份资料','add','outline','plus')}</div>`
  return [...s.items].reverse().filter(i=>[i.title,i.content,member(i.owner).name,i.purpose].join(' ').toLowerCase().includes(q.toLowerCase())).map(fileRow).join('')||`<div class="empty">没有找到相符资料${btn('清空搜索','clear-search','plain')}</div>`
}
function setCandidate(text,source){
  const form=$('[data-do=preview]')
  const box=form.elements.content
  const before=box.value
  const status=form.querySelector('.candidate-source')
  const previous=status.firstChild?.textContent||''
  box.value=text
  status.textContent=source
  if(before!==text){
    status.insertAdjacentHTML('beforeend',btn('撤销提取','undo-excerpt','plain','undo'))
    form.undoChoice=()=>{box.value=before;status.textContent=previous;box.focus()}
  }
  box.oninput=()=>{status.textContent='你已编辑这段内容，尚未共享。'}
  box.focus()
}
function privateAI(){
  return title('先在个人空间整理想法，只发送你确认过的片段。')+`<div class="grid"><section class="panel">
    <h2>从个人对话中摘录</h2><p>粘贴你选中的内容。默认只在本页按关键词提取一句，离开页面即清空。</p>
    <form data-do="preview">
    ${area('个人 AI 片段','raw','','例如，刚才讨论的接口调整可能影响后端同学。',true)}
    <div class="actions">${btn('提取候选','excerpt','outline','ai')}${config.model?btn('交给本地模型提炼','model','plain'):''}</div>
    <small class="candidate-source" role="status">尚未提取。你也可以直接填写下方内容。</small>
    <hr>${area('拟共享内容','content','','核对措辞，删掉不适合分享的细节。')}
    ${s.custom?btn('保存到个人资料','save-private','outline','lock'):''}${hasPeers()?select('接收人','to',{'':'请选择一位成员',...recipients()},''):'<small>加入队友后可发送摘录。个人对话原文不会随摘录保存。</small>'}
    ${hasPeers()?field('用途','purpose','','例如，核对 V2 接口返回值')+submit('预览共享'):btn('项目成员','members','plain')}</form></section>
    <div class="stack"><section class="panel processing">
      <h2>处理方式</h2>
      <div class="method">${I('file',18)}<div><strong>浏览器规则提取</strong><p>优先选取最后一条包含变更、决定或需求等关键词的句子。原文留在本页。</p></div></div>
      <div class="method">${I('ai',18)}<div><strong>本地模型 · ${config.model?'可按次授权':'未启用'}</strong>
        <p>${config.model?'仅在你确认后，片段才会交给项目主机上的模型。':'项目主机没有配置模型。你可以用规则提取或手动摘录。'}</p></div></div>
    </section><section class="panel"><div class="eyeline">${icon('lock')} 共享边界</div>
    <p>接收人只会看到预览中的摘录、用途、分享人和适用版本。摘录会作为建议保存，不能直接改变正式规则。</p>
    <small>没有连接你的个人 AI 账号。发送后可在下方撤回分享。</small></section>
    <section class="panel"><h2>我的定向分享</h2>${s.items.filter(i=>i.kind==='note'&&i.owner===s.me&&i.to!=='private').reverse().map(i=>`<div class="sent"><small>给 ${user(i.to)} · ${esc(i.purpose)}</small><p>${esc(i.content)}</p>${btn('撤回分享','remove','plain','',i.id)}</div>`).join('')||'<p>还没有发送过摘录</p>'}</section></div></div>`
}
function fillTimingQuestion(){
  const input=app.querySelector('input[name=question]')
  if(!input||s.me!=='jia'||input.value.trim()||s.checks.hasTiming)
    throw Error('已有问题或占位规则，请先核对现有设置。')
  input.value=timingQuestion
  input.form.elements.questionKind.checked=true
  input.focus()
}
function settings(){
  const p=s.project
  return title('项目负责人确认交付条件，每位成员可以修改自己的显示名称。')+
    `<div class="grid"><section class="panel"><h2>本次交付</h2><form data-do="project">
    <fieldset ${s.me==='jia'?'':'disabled'}>
    ${field('项目名称','name',p.name)}${field('交付目标','goal',p.goal,'本周需要完成什么？',true)}
    <div class="two">${field('适用版本','version',p.version)}${field('程序包编号','build',p.build,'可空',true)}</div>
    ${area('当前规则','rule',p.rule,'每行一个字段，如「截止时间：周五」',true)}
    ${field('待澄清的问题','question',p.question,'请写一个能区分不同结果的例子',true)}
    ${s.me==='jia'&&!s.checks.hasTiming&&!p.question?btn('填入名额例题','fill-question','plain'):''}
    <label class="inline"><input type="checkbox" name="questionKind" value="timing" ${p.questionKind==='timing'?'checked':''}>按报名占位例题发起核对</label>
    <small>${s.custom?'问题面向全体在组成员，全部独立提交后互看。':'示例和固定角色试用由负责人和后端测试分别作答。'}名额例题允许保留其他规则，已有明确占位规则时关闭。手写问题只在规则为空时开启。</small>
    <small>保存前请注意，修改规则、问题、题型或版本会清空原答案。</small>
    <label class="inline"><input type="checkbox" name="split" ${p.split?'checked':''}>允许分段录制</label>
    </fieldset>${s.me==='jia'?submit('保存项目设置'):'<small>仅项目负责人可以变更条件。</small>'}</form></section>
    <div class="stack"><section class="panel"><h2>我的资料</h2><form data-do="profile">${field('显示名称','name',member(s.me).name)}
      ${teamSpace()&&s.me!=='jia'?field('负责内容','role',member(s.me).role,'例如，演示视频',true):''}
      ${submit(teamSpace()?'保存我的资料':'更新名称','outline')}</form></section>
    <section class="panel"><div class="spread"><h2>项目成员</h2>${s.custom?btn('管理成员','members','plain'):''}</div>${activeMembers().map(m=>`<div class="person">${avatar(m.id)} ${esc(m.name)}<small>${esc(m.role)}</small></div>`).join('')}</section>
    <section class="panel"><h2>判断范围</h2><p>文字匹配根据标题、版本、程序包和关键词给出候选。对照同版本同程序包的文字、讲解稿和测试记录。个人 AI 摘录仅作为建议。图片、视频和 PDF 由人验看。</p></section></div></div>`
}
function updateScope(form){
  const to=form.elements.to.value, hint=form.querySelector('.scope-hint')
  if(!hint)return
  const target=member(to)
  hint.innerHTML=!to?'请重新选择接收人。':to==='all'?I('team',15)+' 项目全员可见，包括以后加入的队友。':
    to==='private'?I('lock',15)+' 仅你可见。保存后可以更改共享范围。':
    I('link',15)+' 仅你和'+esc(target?.name)+'可见。'
}
function addPopup(reply=null,task=null,recipient=null){
  shareInput=null
  const p=s.project,visibleTo=reply?.owner||recipient||(s.custom?'private':'all')
  const choices=reply?{[reply.request.kind]:kinds[reply.request.kind]}:Object.fromEntries(Object.entries(kinds).filter(([k])=>k!=='note'))
  popup(reply?'回复并交付':recipient?'发资料给 '+member(recipient).name:'添加资料',`${reply?`<input type="hidden" name="replyId" value="${esc(reply.id)}"><p class="quote">回复给 ${user(reply.owner)} · ${esc(reply.content)}${reply.supplement?`<small>${requestedText(reply)}</small>`:''}</p>`:''}
    <label class="upload">
      ${I('folder',23)}<span><b>选取文件</b>，或拖到这里 <small>也可以直接填写下方文字</small></span>
      <input type="file" id="upload" aria-label="选取文件" accept=".txt,.md,.docx,.png,.jpg,.jpeg,.webp,.mp4,.webm,.pdf,.pptx,.xlsx,.csv,.zip">
    </label>
    <div class="file-state" role="status"></div>
    <small class="formats">TXT、MD、DOCX 提取正文。图片、录屏、PDF、PPTX、XLSX、CSV、ZIP 保留原件。上限 12 MB。</small>
    ${field('标题','title',task?task.query+kinds[task.kind]:'','例如，报名流程连续录屏')}
    <div class="two">${select('资料类型','kind',choices,reply?.request.kind||task?.kind||'text')}
      ${select('共享范围','to',reply?{[reply.owner]:member(reply.owner).name}:ranges(),visibleTo)}</div>
    <small class="scope-hint"></small>
    ${area('正文或说明','content','','讲解稿中可写「答辩 PPT 需要待审核页面截图。」',true)}
    ${reply?`<small>按请求版本交付 · ${ver(reply)}</small><input type="hidden" name="version" value="${esc(reply.version)}">
      <input type="hidden" name="build" value="${esc(reply.build)}">`:
      `<details class="more"><summary>版本与程序包 <small>${ver(p)} · 可修改</small></summary>
      <div class="two">${field('版本','version',p.version)}${field('程序包编号','build',p.build,'可空',true)}</div></details>`}
    ${foot(reply?'提交给请求人':s.custom?'保存资料':'分享给项目')}`,'add')
  const form=modal.querySelector('form')
  form.elements.title.maxLength=160
  form.elements.content.maxLength=32000
  updateScope(form)
  const drop=form.querySelector('.upload')
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')}
  drop.ondragleave=()=>drop.classList.remove('drag')
  drop.ondrop=e=>{
    e.preventDefault()
    drop.classList.remove('drag')
    if(e.dataTransfer.files.length!==1)return warn(Error('每次请选择一个文件'))
    const input=form.querySelector('#upload')
    input.files=e.dataTransfer.files
    input.dispatchEvent(new Event('change',{bubbles:true}))
  }
}
function taskPopup(n){
  const sent=sentFor(n)
  const targets=recipients()
  const canSend=!outgoing(n)&&Object.keys(targets).length>0
  const edit=n.origin?btn('修改讲解稿','script','plain','',n.origin):btn('取消这项需求','cancel-need','plain','',n.id)
  const supply=btn('补充材料','supply','outline','plus',s.tasks.indexOf(n))
  const choices=teamSpace()?{'':'选择一位队友',...targets}:targets
  const initial=teamSpace()?'':s.me==='yi'?'bing':'yi'
  popup(n.title,`<section class="quote">${esc(n.sourceLine||n.query)}<small>${ver(n)} · ${n.origin?'从你的讲解稿提取':'你添加的需求'}</small></section>
    ${taskEvidence(n)}
    ${sent.map(i=>`<div class="spread"><div>${user(i.to)}${deliveryInfo(i)}</div>${i.request.open?btn('查看进度','progress','plain','',i.id):btn('查看请求','file','plain','',i.id)}</div>`).join('')}
    ${canSend?`${select('接收人','to',choices,initial)}
      ${area('将发出的内容','content','请补充'+n.query+kinds[n.kind]+'。')}
      ${field('对方看到的用途','purpose','补充'+kinds[n.kind])}
      <small>接收人会看到用途、请求内容、你的名字、所需类型和版本。发送前请检查文字，避免带入私人信息。</small>
      <input name="requestId" type="hidden" value="${esc(n.id)}">
      ${foot('确认发送',edit+supply)}`:`<footer>${edit}${supply}${!hasPeers()&&teamSpace()?btn('邀请成员','invite','primary'):''}</footer>`}`,canSend?'request':'')
}
async function previewFile(i){
  if(!i.attachment)return
  const target=$('#attachment')
  let r
  try{
    r=await request('/api/file/'+i.id,{headers:headers()})
    if(!r.ok)throw Error('附件已不可用，请刷新项目并联系分享人。')
  }catch(e){
    if(target!==$('#attachment'))return
    target.innerHTML=btn('重试加载附件','retry-file','outline','sync',i.id)
    throw e
  }
  const file=await r.blob()
  if(target!==$('#attachment'))return
  blob=URL.createObjectURL(file)
  target.innerHTML=(file.type.startsWith('image')?`<img alt="共享图片" src="${blob}">`:file.type.startsWith('video')?`<video controls src="${blob}"></video>`:'')+`<a href="${blob}" download="${esc(i.title)}">下载附件</a>`
}
function display(i){
  return `<small>${user(i.owner)} · ${ver(i)} · ${scope(i)}</small>
    ${i.purpose?`<strong>${esc(i.purpose)}</strong>`:''}
    <section class="quote">${esc(i.content||'见附件')}</section>
    <div id="attachment">${i.attachment?'正在载入附件…':i.sample||i.content.includes('【模拟素材】')?'<small>演示文字样本，无真实附件。</small>':''}</div>`
}
async function filePopup(i,n){
  if(n) {
    const previous=n.previous?.item===i.id?n.previous:null
    const request=i.replyId&&i.forNeed===n.id?outgoing(n):null
    const direct=request?.id===i.replyId&&!!request
    popup('核对'+kinds[n.kind],`<p>${esc(n.title)} · 关键词「${esc(n.query)}」</p><h3>${esc(i.title)}</h3>${display(i)}${taskEvidence(n)}
      ${n.status==='recheck'?`<p class="warning">${previous?'相关规则已变，请重新核对用途。':'队友交付了新材料，请重新验收。'}</p>`:''}
      ${previous?`<div class="last-review"><div class="grow"><strong>上次判断 · ${status[previous.result]}</strong>
        <small>${esc(previous.reason)} ${previous.notify?'已发给分享人。撤销不能收回已读内容。':'仅自己可见'}</small></div>
        ${btn('撤销本次判断','undo-review','plain','undo',s.tasks.indexOf(n))}</div>`:''}
      <small>请实际验看后再确认。此选择只对这个用途有效。</small>
      ${field('核对备注','reason','','例如，还缺审核通过的画面',true)}
      ${i.owner!==s.me?`<label class="inline"><input type="checkbox" name="notify">将本次判断和备注发给分享人（${user(i.owner)}）</label>`:''}
      ${i.owner!==s.me?'<small class="notify-hint" aria-live="polite">「需要补充」仅自己记录，判断和备注不会发送。</small>':''}
      ${direct&&request.delivery==='more'?'<p class="warning">已发过补交要求。仅自己确认不会撤销对方的补交提醒。如已够用，请勾选发送并确认。</p>':''}
      <footer>${btn('需要补充','decision','plain','','rejected')}${n.status==='accepted'?'':btn('仅标为收到','decision','outline','','received')}${btn('确认够用','decision','primary','check','accepted')}</footer>`)
    const notify=modal.querySelector('[name=notify]')
    if(notify)notify.onchange=()=>{
      modal.querySelector('.notify-hint').textContent=notify.checked?
        (direct?'选择「需要补充」将向'+member(i.owner).name+'发送补交要求和备注。':
          '判断和备注将发给'+member(i.owner).name+'，不会发起定向补交。'):
        '「需要补充」仅自己记录，判断和备注不会发送。'
    }
    modal.querySelector('form').dataset.target=n.id
    modal.querySelector('[name=reason]').maxLength=200
  } else popup(i.title,display(i)+`${deliveryInfo(i)}${replyActions(i)}${i.content?btn('导出文字','export','plain','',i.id):''}${s.custom&&!i.request&&!i.replyId&&i.owner===s.me?btn('调整可见范围','visibility','outline','',i.id):''}<footer>${i.owner===s.me?btn('撤回分享','remove','plain','',i.id):''}${i.owner===s.me&&i.kind==='script'?btn('修改讲解稿','script','outline','',i.id):''}${btn('关闭资料','close','primary')}</footer>`)
  await previewFile(i)
}
function comparison(c){
  const source=c.kind==='test'?'实测记录':c.item.kind==='script'?'讲解稿原文':'文字资料原文'
  return `<div class="diff"><div><small>${source}</small>${esc(c.line)}</div><div><small>项目规则</small>${esc(c.expected||c.reference||s.project.rule)}</div></div>`
}
function reviewScript(i,c=s.conflicts.find(x=>x.item.id===i.id)){
  const canAdopt=proposedEdit(i.content,c)
  popup(c?'核对旁白':'修改讲解稿',`<input type="hidden" name="id" value="${esc(i.id)}"><small>${esc(i.title)} · ${ver(i)} · ${scope(i)}</small>
    ${c?`<div class="eyeline">${I('alert',16)} 规则检测 · ${esc(conflictName(c))}</div>${comparison(c)}
      <div class="spread"><small>${canAdopt?'仅替换草稿中这一句，保存后才生效。':'这句话出现多次，请直接在原稿中核对。'}</small>
      ${canAdopt?btn('采用当前规则','adopt','outline','swap',s.conflicts.indexOf(c)):''}</div>`:'<div class="quote">'+esc(s.project.rule||'尚未设置项目规则')+'</div>'}
    ${area('讲解稿全文','content',i.content)}<small>保存后，原可见范围内的成员会看到修改。</small>${foot('保存讲解稿')}`,'edit')
}
function adoptRule(k){
  const box=modal.querySelector('textarea')
  const patch=proposedEdit(box.value,s.conflicts[k])
  if(!patch)throw Error('原句已改变或重复，请手动核对')
  const original=box.value
  box.setRangeText(patch.value,patch.at,patch.end,'select')
  const button=modal.querySelector('[data-act=adopt]')
  button.innerHTML=I('undo',17)+'撤销替换'
  button.dataset.act='undo-adopt'
  // Never overwrite later typing during undo.
  const reset=()=>{button.dataset.act='adopt';button.innerHTML=I('swap',17)+'采用当前规则'}
  box.addEventListener('input',reset,{once:true})
  box.undoAdoption=()=>{
    box.value=original
    box.removeEventListener('input',reset)
    reset()
    box.focus()
    box.setSelectionRange(patch.at,patch.end)
  }
  box.focus()
}
function taskEvidence(n){
  const script=s.items.find(i=>i.id===n.origin)
  return `<div class="match-proof">
    <div class="eyeline">${I('link',16)} ${n.candidate?'为什么匹配':'匹配条件'} · 规则检测</div>
    <p>${esc(matchSummary(n))}</p>
    <small>${kinds[n.kind]} · ${ver(n)} · ${script?'提取自「'+esc(script.title)+'」':'你提出的需求'}</small>
    ${n.sourceLine?`<small>原句「${esc(n.sourceLine)}」</small>`:''}
  </div>`
}
function showWhy(){
  const {sources,matches,derived,comparison:summary}=checkSummary(s)
  const test=s.items.find(i=>i.id===s.checks.testId)
  const traces=s.checks.traces
  const sourceList=sources.filter(i=>s.checks.documentIds.includes(i.id)||i.id===s.checks.testId||traces.some(t=>t.id===i.id))
  const start=s.tasks.find(n=>n.id===s.startTaskId)
  const origin=start&&s.items.find(i=>i.id===start.origin)
  const conflicts=s.conflicts.map((c,k)=>`<section class="proof">
    <div class="spread"><h3>${esc(conflictName(c))}</h3>
    ${canEditConflict(c)?btn('核对这处','resolve','outline','edit',k):btn(c.kind==='test'?'查看记录':'打开原件','file','outline','',c.item.id)}</div>
    <small>${esc(c.item.title)} · ${user(c.item.owner)} · ${ver(c.item)}</small>${comparison(c)}</section>`).join('')
  const rules=`<div class="quote">${esc(s.project.rule||'负责人暂未设置规则')}</div>`
  popup('同知的核对依据',`<div class="eyeline">${I('layers',16)} 规则检测 · 本页没有调用模型</div>
    ${discussionProof()}
    ${conflicts||`<section class="proof"><h3>项目规则 · ${ver(s.project)}</h3>${rules}
      <small>${esc(summary)}。按同名字段和明确的报名占位说法比对。</small></section>`}
    ${s.project.build||test?`<section class="proof"><h3>同一程序包的实测</h3>
      ${traces.map(t=>{
        const source=s.items.find(i=>i.id===t.id)
        return `<small>${esc(source.title)} · ${user(source.owner)} · ${ver(source)} · ${esc(t.trace)}</small>`
      }).join('')}
      <p>${esc(testSummary(s))}</p></section>`:''}
    ${origin?`<p class="quote">项目允许分段录制。「${esc(origin.title)}」· ${ver(origin)} 开场已定，「${esc(start.title)}」仍缺录屏，可以先录开场。</p>`:''}
    <section class="proof"><h3>交接材料 · ${matches} / ${s.tasks.length} 项有候选</h3>
      <small>从你的讲解稿提取 ${derived} 项，手动添加 ${s.tasks.length-derived} 项。图片、视频和附件原件仍需你验看。</small>
      ${s.tasks.map((n,k)=>`<button class="explain-row" data-act="${n.candidate?'review':'detail'}" data-key="${k}">
        <span class="grow"><strong>${esc(n.title)}</strong><small>${esc(matchSummary(n))}</small></span>${I('right',16)}</button>`).join('')}
    </section>
    ${conflicts?`<details class="more"><summary>项目规则全文 · ${ver(s.project)}</summary>${rules}</details>`:''}
    ${sourceList.length?`<details class="more"><summary>查看本次核对的资料（${sourceList.length}）</summary>${sourceList.map(fileRow).join('')}</details>`:''}
    <small>只核对你能看到的资料。修改、发送和验收均由你决定。</small>
    ${footNote()}`)
}
function footNote(){
  return '<footer>'+btn('项目条件','nav','outline','','settings')+btn('知道了','close','primary')+'</footer>'
}
async function projects(){
  if(!s.demo&&!config.real){people();return}
  const items=await api('/api/projects')
  popup('切换工作空间',(config.real?[...items,{name:'示例 · 校园活动报名系统',id:'default'}]:items).map(p=>`<button data-act="choose" data-key="${esc(p.id)}" class="spaceitem ${p.id===projectId?'selected':''}">${I('cube')}<span>${esc(p.name)}</span>${p.id===projectId?I('check'):''}</button>`).join('')+btn('新建项目','new','primary','plus')+(config.real?btn('加入项目','join','outline','link')+btn('全部项目','lobby','plain'):''))
}
async function choose(id,role){
  const old=projectId, who=sessionStorage.demoUser
  projectId=id
  sessionStorage.demoUser=role
  epoch++
  watcher=null
  try{
    const data=await api()
    s=data
    if(config.real&&id!=='default')localStorage.setItem(localKey('recent'),id)
    localStorage.setItem(config.real?localKey('active'):'coknow:project',id)
    stale=false;filter='all';page='home';close();clearNotice();paint();window.scrollTo(0,0)
  }catch(e){
    projectId=old;sessionStorage.demoUser=who||'ding';throw e
  }
}
async function enterCreated(id,message){
  close()
  try{await choose(id,'jia');notice(message)}
  catch{
    localStorage.setItem(localKey('recent'),id)
    await lobby()
    warn(Error(message+'，加载项目详情失败。可以从项目列表重新打开。'))
  }
}
function newProject(){
  popup('新建项目',`${field('项目名称','name','','例如，软件创新大赛')}
    ${config.real?field('我的显示名','displayName',identity(),'队友看到的名字'):''}
    <details class="more"><summary>交付目标和规则 <small>可稍后填写</small></summary>
      ${field('交付目标','goal','','例如，周五提交演示视频',true)}
      ${area('核对规则','rule','','每行一个字段，例如「截止时间：周五」',true)}
    </details>
    <small>你是项目负责人，创建后就能邀请队友。</small>${foot('创建项目')}`,'create')
  const name=modal.querySelector('[name=name]')
  name.maxLength=60
  modal.querySelector('[name=goal]').maxLength=180
  modal.querySelector('[name=rule]').maxLength=300
  name.focus()
}
function searchModal(){
  popup('搜索项目资料',`<input id="quick-find" aria-label="搜索项目资料" placeholder="输入文件名、正文或分享人"><div id="quick-results">${results('')}</div>`)
  $('#quick-find').focus()
}
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&s&&!modal.open){e.preventDefault();searchModal()}
})
document.addEventListener('input',e=>{
  if(e.target.id==='quick-find')$('#quick-results').innerHTML=results(e.target.value)
})
function people(switching=false){
  popup(switching?'切换成员':'项目成员',s.members.map(m=>switching?btn(m.name+' · '+m.role,'switch-to',m.id===s.me?'primary':'outline','',m.id):`<div class="person">${avatar(m.id)} ${esc(m.name)} <small>${esc(m.role)}</small></div>`).join('')+
    (s.demo?'<small>当前为角色模拟。切换视角可查看相应成员收到的资料，不会向真实队友发消息。</small>':''))
}

let pendingDir=null
async function chooseSync(){
  if(watcher){watcher=null;paint();notice('已停止同步。已共享的文件可单独撤回。');return}
  if(!window.showDirectoryPicker)throw Error('当前浏览器不支持目录授权，请用电脑 Chrome 本机版或手动添加资料')
  const dir=await window.showDirectoryPicker()
  const entries=await scan(dir)
  pendingDir={dir,entries,ids:new Map(),version:s.project.version,build:s.project.build}
  popup('确认同步范围',`<p>将向项目全员共享「${esc(dir.name)}」顶层的 TXT、Markdown 内容，包括后续新增和更新。请只选择专用共享目录。</p>
    <section class="quote">${entries.map(i=>esc(i.title)+' · '+kinds[i.kind]).join('\n')||'当前无匹配文件'}</section>
    <small>按文件名识别讲解稿和测试记录。仅停留在项目资料页时每 15 秒检查，沿用 ${ver(s.project)}。删除源文件将撤回对应资料。版本或身份变化时停止同步。</small>${foot('授权并同步')}`,'watch')
}
let scanning=false
async function syncFolder(){
  const w=watcher
  if(!w||scanning||busy||modal.open||page!=='folder'||document.activeElement.matches('input'))return
  if(w.version!==s.project.version||w.build!==s.project.build){watcher=null;paint();notice('版本变化，已停止目录同步');return}
  scanning=true
  try {
    const entries=await scan(w.dir)
    const jobs=[]
    for(const i of entries){
      const id=w.ids.get(i.title), prev=s.items.find(x=>x.id===id)
      if(id&&!prev)continue
      if(!id)jobs.push({type:'add',item:{...i,to:'all',version:w.version,build:w.build}})
      else if(i.content.trim()!==prev.content)jobs.push({type:'sync',id,content:i.content})
    }
    for(const [name,id] of w.ids) if(!entries.some(x=>x.title===name)&&s.items.some(i=>i.id===id))jobs.push({type:'remove',id})
    for(const action of jobs){
      if(watcher!==w||modal.open||page!=='folder'||busy)return
      const data=await api('/api/data',{revision:s.revision,action})
      if(watcher!==w)return
      s=data
      if(action.type==='add')w.ids.set(action.item.title,s.items.at(-1).id)
      if(action.type==='remove')for(const [name,id] of w.ids)if(action.id===id)w.ids.delete(name)
    }
    if(jobs.length && !modal.open && page==='folder'){paint();notice('已同步 '+jobs.length+' 份资料')}
  }catch(e){watcher=null;paint();notice('已暂停同步。'+e.message)}
  finally{scanning=false}
}
async function action(key,k){
  if(busy)return
  const i=s?.items.find(x=>x.id===k)
  switch(key){
    case 'retry':await boot();break
    case 'retry-file':await previewFile(i);break
    case 'dismiss':$('#page-error').replaceChildren();break
    case 'reconcile':await reconcile();break
    case 'signin':accessScreen(false);break
    case 'signup':accessScreen(true);break
    case 'signout':
      await api('/api/session',{kind:'out'})
      localStorage.removeItem(localKey('active'))
      sessionStorage.removeItem(localKey('nick'))
      sessionStorage.removeItem('ck:join')
      localStorage.setItem('ck:session-change',String(Date.now()))
      location.reload()
      break
    case 'lobby':await lobby();break
    case 'kickcheck':popup('移除成员',`<p>移除 ${user(k)} 后，对方将无法进入项目。已分享的内容会留在项目中。</p><footer>${btn('取消','close','plain')}${btn('确认移除','kick','primary','',k)}</footer>`);break
    case 'kick':await change({type:'kick',id:k},'已移除');manage();break
    case 'invite':invitePanel();break
    case 'makeinvite':case 'abortinvite':
      await change({type:'invite',cancel:key==='abortinvite'})
      invitePanel();notice(key==='abortinvite'?'原邀请码已失效':'邀请码已生成')
      break
    case 'copycode':case 'copyurl':{
      if(!s.invite||s.invite.expires<=Date.now()){invitePanel();throw Error('邀请已过期，请重新生成')}
      const text=key==='copycode'?s.invite.code:location.origin+'/#join='+s.invite.code
      try{await navigator.clipboard.writeText(text);notice(key==='copycode'?'邀请码已复制':'邀请链接已复制')}
      catch{
        const label=document.createElement('label')
        label.textContent='请手动复制'
        const box=document.createElement('input')
        box.value=text;box.readOnly=true;label.append(box)
        modal.querySelector('.manual-copy')?.remove()
        label.className='manual-copy';modal.querySelector('form').append(label)
        box.select()
      }
      break
    }
    case 'join':joinProject();break
    case 'clear-file':{
      const form=modal.querySelector('form')
      form.querySelector('#upload').value=''
      form.querySelector('.file-state').replaceChildren()
      form.querySelector('.formats').hidden=false
      if(form.elements.title.value===form.dataset.autoTitle)form.elements.title.value=form.elements.title.defaultValue
      if(!form.elements.replyId)form.elements.kind.value=form.dataset.startKind
      shareInput=null
      break
    }
    case 'decline':
      popup('暂时无法提供',`<p>只有 ${user(i.owner)} 能看到你的回复。对方可以另找队友。</p>
        <input name="id" type="hidden" value="${esc(i.id)}">${field('原因（选填）','reason','','例如，当前版本还没有完整录屏',true)}
        ${foot('确认回复')}`,'decline')
      modal.querySelector('[name=reason]').maxLength=150
      break
    case 'progress':progress(i);break
    case 'reply':addPopup(i);break
    case 'supply':addPopup(null,s.tasks[k]);modal.querySelector('form').dataset.supply=k;break
    case 'visibility':visibility(i);break
    case 'export':exportText(i);break
    case 'save-private':await addPersonalNote();break
    case 'projects':await projects();break
    case 'choose':await choose(k,k==='default'?'ding':'jia');break
    case 'new':newProject();break
    case 'filter':
      filter=k;paint()
      app.querySelector('.seg [aria-pressed=true]').focus({preventScroll:true})
      break
    case 'clear-search':{
      const input=$('#quick-find')||$('#search')
      input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()
      break
    }
    case 'find':searchModal();break
    case 'history':popup('交接记录',historyList());break
    case 'draft':addPopup();modal.querySelector('[name=kind]').value='script';break
    case 'nav':
      close();clearNotice()
      filter='all'
      if(stale)await load(true)
      if(!s)return
      page=k;paint();window.scrollTo(0,0);break
    case 'close':close();if(stale)await load(true);break
    case 'refresh':await load(true);if(s)notice('已刷新');break
    case 'logout': watcher=null;delete sessionStorage.access;showLogin();break
    case 'direct-add':addPopup(null,null,k);break
    case 'progress-edit':progressEditor(s.tasks[k]);break
    case 'unpublish':await change({type:'unpublish',id:s.tasks[k].id},'已停止共享进展');break
    case 'members':s.custom?manage():people();break
    case 'switch':people(true);break
    case 'switch-to':await choose(projectId,k);break
    case 'why':showWhy();break
    case 'example':exampleQuestion();break
    case 'draft-question':
      if(!s.discussion||stale)throw Error('资料可能已更新，请先刷新项目并重新核对。')
      close();page='settings';paint()
      fillTimingQuestion()
      break
    case 'fill-question':fillTimingQuestion();break
    case 'focus-answer':($('#ballot input')||$('#ballot')).focus();break
    case 'decide-preview':decisionPreview();break
    case 'need':popup('新增需求',`<small>为自己补充一项用途。请求前只有你能看到这项需求。</small>
      ${field('拿来做什么','title','','例如，实验报告第三节')}
      ${select('所需类型','kind',{image:'截图',video:'录屏',text:'文字资料'},'image')}
      ${field('匹配关键词','query','','例如，性能测试')}
      ${s.items.some(item=>item.replyId&&item.to===s.me)?'<label class="inline"><input type="checkbox" name="reuseReplies">匹配其他需求收到的定向资料</label>':''}
      <label class="inline"><input type="checkbox" name="watch">规则变化时提醒我复查</label>${foot('添加需求')}`,'need');break
    case 'script':reviewScript(i);break
    case 'resolve':{
      const c=s.conflicts[k]
      if(!canEditConflict(c))return filePopup(c.item)
      reviewScript(s.items.find(x=>x.id===c.item.id),c)
      break
    }
    case 'adopt':adoptRule(k);break
    case 'undo-adopt':modal.querySelector('textarea').undoAdoption();break
    case 'undo-review':{
      const n=s.tasks[k]
      await change({type:'undo-review',id:n.id,item:n.candidate.id,at:n.previous.at},'已撤销最近一次判断','home')
      break
    }
    case 'file':await filePopup(i);break
    case 'add':addPopup();break
    case 'watch':await chooseSync();break
    case 'review':await filePopup(s.tasks[k].candidate,s.tasks[k]);break
    case 'detail':taskPopup(s.tasks[k]);break
    case 'cancel-need':await change({type:'cancel',id:k},'已取消');break
    case 'decision':{
      const task=s.tasks.find(n=>n.id===modal.querySelector('form').dataset.target)
      const notify=!!modal.querySelector('input[name=notify]')?.checked
      const message=notify?'已记录并通知分享人':task.candidate.owner!==s.me?'已记录，仅自己可见':'已记录你的判断'
      await change({type:'review',id:task.id,item:task.candidate.id,result:k,reason:modal.querySelector('input[name=reason]').value,notify},message)
      break
    }
    case 'sample':filter='all';await change({type:'sample'},'苏禾已补充模拟录屏，请按实际用途核对');break
    case 'excerpt':{
      const choice=excerptChoice($('[name=raw]').value)
      if(!choice.content)throw Error('请先粘贴一段个人工作结果')
      const reason=choice.keyword?'命中「'+choice.keyword+'」':'没有命中关键词，取最后一句'
      setCandidate(choice.content,'浏览器规则 · '+reason+(choice.truncated?'，截取前 500 字':'')+'。未上传原文。')
      break
    }
    case 'undo-excerpt':$('[data-do=preview]').undoChoice();break
    case 'model':{
      const raw=$('[name=raw]').value
      if(!config.model||!raw.trim()||raw.length>8000)throw Error('请先选取 1 至 8000 字的片段')
      popup('授权本次提炼',`<p>将下方 ${raw.length} 字发送到项目主机上的本地模型。主机维护者可能接触原文。提炼结果只有你确认后才会共享。</p>
        <div class="quote">${esc(raw)}</div><div role="status" class="model-state"></div>${foot('同意本次处理')}`,'model')
      break
    }
    case 'remove':
      if(i.request){
        popup('撤回请求',`<input type="hidden" name="id" value="${esc(i.id)}"><p>撤回发给 ${user(i.to)} 的请求后，对方将无法继续回复。你的需求和已经交付的资料会保留。</p>${foot('确认撤回')}`,'remove')
        break
      }
      popup('撤回分享',`<input type="hidden" name="id" value="${i.id}"><p>撤回「${esc(i.title)}」后，相关成员无法再从项目读取它。已下载或转存的副本无法收回。</p>${foot('确认撤回')}`,'remove');break
    case 'reset':popup('重置演示',`<p>样例和添加的演示资料将恢复到初始状态。小组试用项目不受影响。</p>${foot('确认重置')}`,'reset');break
  }
}
async function send(form){
  if(busy)return
  const type=form.dataset.do
  const values=Object.fromEntries(new FormData(form))
  switch(type){
    case 'auth':
      await api('/api/session',values)
      localStorage.setItem('ck:session-change',String(Date.now()))
      location.reload()
      return
    case 'decline':await change({type,...values},'已告诉请求人');return
    case 'publish':await change({type,...values},'已更新团队进展');return
    case 'visibility':await change({type,...values},'可见范围已保存');return
    case 'join':{
      values.code=values.code.split('#join=').pop().trim()
      const {id}=await api('/api/join',values)
      sessionStorage.setItem(localKey('nick'),values.displayName)
      await enterCreated(id,'已进入项目')
      return
    }
    case 'create':{
      busy=true
      try{
        const {id}=await api('/api/projects',values)
        if(values.displayName)sessionStorage.setItem(localKey('nick'),values.displayName)
        await enterCreated(id,'项目已创建')
      }finally{busy=false}
      return
    }
    case 'login':sessionStorage.access=values.code.trim();page='home';await load(true);return
    case 'decide':await change({type,timing:values.timing},'已追加占位规则，核对结束','home');return
    case 'project':await change({type,changes:{...values,questionKind:values.questionKind||'manual',split:!!values.split}},'已更新项目条件');return
    case 'need':filter='all';await change({type,...values,watch:!!values.watch,reuseReplies:!!values.reuseReplies},'已添加');return
    case 'preview':popup('共享预览',`<p>以下内容将作为一条建议，定向发送给 ${user(values.to)}。</p>
      <small>接收人 · ${user(values.to)} · ${ver(s.project)}</small>
      <strong>用途 · ${esc(values.purpose)}</strong><div class="quote">${esc(values.content)}</div>
      <small>仅发送以上摘录、用途、分享人和适用版本，不附带个人原文。</small>${foot('确认发送',btn('返回修改','close','outline'))}`,'share');return
    case 'share':
    case 'request':{
      const {content,purpose,to}=type==='share'?Object.fromEntries(new FormData(app.querySelector('form'))):values
      await change({type:'add',requestId:values.requestId,item:{kind:type==='share'?'note':'text',title:(type==='share'?'个人 AI 建议':'材料请求')+' · '+purpose,
        content,to,purpose,version:s.project.version,build:s.project.build}},'已定向发送')
      return
    }
    case 'model':{
      const content=$('[name=raw]').value
      const state=form.querySelector('.model-state')
      const controller=new AbortController()
      modelRequest=controller
      state.innerHTML=spinner('正在等待项目主机返回结果。关闭可以停止等待，已发送的片段无法撤回。')
      try{
        const data=await api('/api/suggest',{content,consent:true},controller.signal)
        if(controller.signal.aborted||!form.isConnected)return
        if(typeof data.suggestion!=='string'||!data.suggestion.trim())throw Error('模型没有返回有效内容，请手动摘录')
        close()
        setCandidate(data.suggestion,'本地模型返回的候选 · 请对照原文核实，尚未共享。')
      }finally{
        modelRequest=null
        state.replaceChildren()
      }
      return
    }
    case 'add':
      if(!values.content.trim()&&!shareInput)throw Error('请选择文件，或填写正文后保存')
      if(shareInput?.mime.startsWith('image/')&&values.kind==='video'||shareInput?.mime.startsWith('video/')&&values.kind==='image')throw Error('请核对资料类型与文件是否一致')
      if(s.custom&&['image','video'].includes(values.kind)&&!shareInput?.mime?.startsWith(values.kind+'/'))throw Error('请为截图或录屏选择对应文件。文字说明可以保存为文字资料。')
      filter='all'
      if(values.replyId){
        await change({type,item:values,file:shareInput,replyId:values.replyId},'已交付，可在交接台查看进度','home')
        return
      }
      await change({type,item:values,file:shareInput},values.kind==='script'?'已核对讲解稿，请查看结果':values.to==='private'?'已保存，仅自己可见':'资料已分享',values.kind==='script'?'home':'folder');return
    case 'watch':
      watcher=pendingDir;pendingDir=null;close();paint();await syncFolder();return
    case 'reset':
      watcher=null;sessionStorage.demoUser='ding'
      s=await api();await change({type},'演示已重置','home');return
    case 'remove':
    case 'answer':
    case 'edit':
    case 'profile':
      await change({type,...values},type==='remove'?'已撤回':'已保存')
      if(type==='profile'&&teamSpace())sessionStorage.setItem(localKey('nick'),values.name.trim())
      return
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]')
  if(modelRequest&&b?.dataset.act==='close')return close()
  if(b)runCommand(b,()=>action(b.dataset.act,b.dataset.key))
})
document.addEventListener('invalid',e=>{
  const section=e.target.closest('details')
  if(section)section.open=true
},true)
document.addEventListener('submit',e=>{
  e.preventDefault()
  if(e.target.dataset.reading)return
  runCommand(e.submitter,()=>send(e.target))
})
document.addEventListener('input',e=>{
  if(e.target.id==='search')$('#results').innerHTML=results(e.target.value)
  if(e.target.name==='question')e.target.form.elements.questionKind.checked=false
})
document.addEventListener('change',async e=>{
  if(e.target.name==='to'&&e.target.form)updateScope(e.target.form)
  if(e.target.id!=='upload'||!e.target.files[0])return
  const f=e.target.form,file=e.target.files[0]
  const current=()=>f.isConnected&&e.target.files[0]===file
  const state=f.querySelector('.file-state'),send=f.querySelector('[type=submit]')
  const originalKind=f.elements.kind.value
  f.dataset.startKind??=originalKind
  f.dataset.reading='true'
  send.disabled=true
  shareInput=null
  $('#error').replaceChildren()
  state.innerHTML=spinner('读取 '+file.name)
  try{
    const data=await parseFile(file)
    if(!current())return
    if(f.elements.replyId&&data.kind!==originalKind&&!(originalKind==='text'&&['test','script'].includes(data.kind))){
      throw Error('请上传请求中指定类型的文件')
    }
    if(!f.elements.replyId&&f.elements.kind.value===originalKind){
      f.elements.kind.value=!data.file&&originalKind==='script'?'script':data.kind
    }
    if(!f.elements.title.value||f.elements.title.value===f.dataset.autoTitle||f.elements.title.value===f.elements.title.defaultValue){
      f.dataset.autoTitle=((f.dataset.supply!==undefined&&data.file?s.tasks[f.dataset.supply].query+' · ':'')+data.title).slice(0,160)
      f.elements.title.value=f.dataset.autoTitle
    }
    if(!data.file)f.elements.content.value=data.content
    shareInput=data.file
    state.innerHTML=`${I('check',16)}<span>${esc(file.name)} · ${data.file?Math.max(1,Math.round(file.size/1024))+' KB':'已提取 '+data.content.length+' 字'}</span>${data.file?btn('移除文件','clear-file','plain'):''}`
    f.querySelector('.formats').hidden=true
  }catch(err){
    if(!current())return
    state.replaceChildren();e.target.value=''
    f.querySelector('.formats').hidden=false
    warn(err)
  }finally{
    if(f.isConnected&&(current()||!e.target.files[0])){
      delete f.dataset.reading
      send.disabled=false
    }
  }
})
window.addEventListener('storage',e=>{
  if(e.key==='ck:session-change'&&config?.local){
    watcher=null;close();s=null
    app.replaceChildren()
    location.reload()
  }
})
async function boot(){
  loading('正在打开工作空间')
  try{
    const init=await request('/api/config')
    config=await readJSON(init)
    if(!init.ok&&init.status!==401)throw Error(config.error||'暂时无法连接工作空间')
    const code=location.hash.match(/^#join=([a-f0-9-]{36})$/i)?.[1]
    if(code){sessionStorage.setItem('ck:join',code);history.replaceState(null,'','/')}
    if(init.status===401)signIn()
    else if(config.login)accessScreen()
    else if(config.real){
      projectId='default'
      const invite=sessionStorage.getItem('ck:join')
      const current=localStorage.getItem(localKey('active'))
      if(invite){
        await lobby()
        joinProject(invite)
        sessionStorage.removeItem('ck:join')
      }else if(current&&current!=='default'){
        try{await choose(current,'jia')}catch(e){await lobby();notice(e.message)}
      }else await lobby()
    }
    else if(config.demo||sessionStorage.access){
      if(!config.demo)projectId='default'
      try{await load(true)}catch(e){
        if(projectId==='default')throw e
        projectId='default';localStorage.removeItem('coknow:project');await load(true)
      }
    }
    else showLogin()
    if(!booted){
      booted=true
      setInterval(()=>{
        if(s&&!busy&&!inFlight&&!scanning&&!document.hidden)load().catch(warn)
      },5500)
      setInterval(syncFolder,15000)
    }
  }catch(e){
    if($('.gate'))warn(e)
    else unavailable(e)
  }
}
boot()
