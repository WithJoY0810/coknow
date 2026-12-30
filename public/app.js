import {parseFile,excerpt,scan,guessKind} from './files.js'
const $=s=>document.querySelector(s)
const app=$('#app'),modal=$('#modal')
const esc=v=>String(v??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]))
const drawings={
 home:'M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z',
 folder:'M3 19V5q0-1 1-1h5l3 3h8q1 0 1 1v11q0 1-1 1H4q-1 0-1-1 M3 10h18',
 ai:'M10 4q0 8-7 9 7 1 7 8 1-7 8-8-7-1-8-9 M19 2v6m-3-3h6',
 settings:'M3 6h8m4 0h6M3 17h3m4 0h11 M11 3h4v6h-4zM6 14h4v6H6z',
 plus:'M5 12h14M12 5v14',arrow:'M5 12h14m-5-5 5 5-5 5',right:'m9 6 6 6-6 6',
 check:'m4 12 5 5 11-11',down:'m6 9 6 6 6-6',close:'m6 6 12 12M6 18 18 6',
 video:'M3 6h13v12H3z M16 10l5-3v10l-5-3z',image:'M3 4h18v16H3z M4 16l5-5 5 5 3-3 4 4 M16 8h.2',
 text:'M6 3h8l5 5v13H5V3z M13 3v6h6 M9 13h6m-6 4h4',
 note:'M4 4h16v13H9l-5 4z M8 9h8m-8 4h5',
 test:'M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3 M7 15h10',
 alert:'M12 4 2 21h20L12 4z M12 10v4m0 3v.1',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3m-4 4v3',
 reset:'M4 10a8.5 8.5 0 111 7M4 4v6h6',
 team:'M3 21v-2a6 5 0 0112 0v2 M13 7a4 4 0 11-8 0 4 4 0 018 0 M16 4a4 4 0 010 7m2 4q4 0 4 6',
 swap:'M4 8h16l-4-4M20 16H4l4 4',clock:'M21 12a9 9 0 11-18 0 9 9 0 0118 0M12 7v5l3 2',
 search:'M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6',sync:'M3 10a9 9 0 0115-5l3 3m0-5v5h-5M21 14a9 9 0 01-15 5l-3-3m0 5v-5h5',
 play:'M7 4l13 8-13 8Z',link:'m8 16 8-8m-7-1 2-2a6 6 0 018 8l-2 2M7 9l-2 2a6 6 0 008 8l2-2',
}
const icon=(name,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${drawings[name==='script'?'text':name]||drawings.text}"/></svg>`
const btn=(label,act,style='',symbol='',data='')=>`<button type="button" data-act="${act}" data-key="${esc(data)}" class="${style}">${symbol?icon(symbol):''}${esc(label)}</button>`
const kinds={text:'文字资料',script:'讲解稿',test:'测试记录',image:'截图',video:'录屏',note:'个人 AI 摘录'}
const status={ready:'待确认',waiting:'缺材料',received:'已收到',accepted:'已确认',rejected:'待补充',recheck:'需复查'}
const links={home:'交接台',folder:'项目资料',ai:'个人 AI',settings:'项目设置'}
const member=id=>s.members.find(m=>m.id===id)
const user=id=>esc(member(id)?.name||'团队')
const avatar=id=>`<span class="avatar ${id}" title="${user(id)}">${esc(member(id).name.slice(0,1))}</span>`
const ver=i=>[i.version,i.build?'#'+i.build:''].map(esc).join(' ')
const tag=i=>`<span class="fileicon ${i}">${icon(i,21)}</span>`
const opt=(o,v)=>Object.entries(o).map(([k,n])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`).join('')
const recipients=()=>Object.fromEntries(s.members.filter(m=>m.id!==s.me).map(m=>[m.id,m.name+' · '+m.role]))
const field=(label,name,val='',placeholder='',optional=false)=>`<label>${esc(label)}<input name="${name}" value="${esc(val)}" placeholder="${esc(placeholder)}" ${optional?'':'required'}></label>`
const area=(label,name,val='',placeholder='',optional=false)=>`<label>${esc(label)}<textarea name="${name}" placeholder="${esc(placeholder)}" ${optional?'':'required'}>${esc(val)}</textarea></label>`
const select=(label,name,o,v)=>`<label>${label}<select name="${name}" required>${opt(o,v)}</select></label>`
const submit=(caption,style='primary')=>`<button type="submit" class="${style}">${caption}</button>`
const foot=(caption,other=btn('取消','close'))=>`<footer>${other}${submit(caption)}</footer>`
let config,s,page='home',busy=false,timer,blob,stale=false,watcher=null,shareInput=null
const headers=()=>({'Content-Type':'application/json','X-Demo-User':sessionStorage.demoUser||'ding',
  'Authorization':'Bearer '+(sessionStorage.access||'')})
async function api(path='/api/data',body) {
  const res=await fetch(path,{method:body?'POST':'GET',headers:headers(),body:body?JSON.stringify(body):undefined})
  if(res.status===401) {showLogin();throw Error('请核对访问码')}
  const data=await res.json()
  if(!res.ok){
    if(res.status===409) stale=true
    throw Error(data.error)
  }
  return data
}
function notice(text){
  const box=modal.open?$('#error'):$('#toast')
  box.textContent=text
  clearTimeout(timer)
  timer=setTimeout(()=>{box.textContent=''},4300)
}
function warn(e){ if(e.name!=='AbortError') notice(e.message||'请检查连接后重试') }
function close(){
  modal.close()
  modal.innerHTML=''
  if(blob) URL.revokeObjectURL(blob)
  shareInput=null
}
function popup(title,body,submitAction='') {
  modal.innerHTML=`<div class="spread"><h2 id="modal-title">${esc(title)}</h2><button aria-label="关闭" data-act="close" class="plain">${icon('close')}</button></div>
    <form data-do="${submitAction}">${body}<p id="error" role="alert"></p></form>`
  if(!modal.open) modal.showModal()
}
modal.addEventListener('cancel',e=>{e.preventDefault();close()})
async function change(action,msg='',goto=page){
  if(busy) throw Error('正在更新，请稍候')
  busy=true
  try {
    s=await api('/api/data',{revision:s.revision,action})
    stale=false
    close()
    page=goto
    paint()
    if(msg) notice(msg)
  } finally {busy=false}
}
function showLogin(){
  s=null
  close()
  app.innerHTML=`<main class="login"><form data-do="login" class="panel"><img src="/mark.svg" width="42" alt=""><h1>加入同知</h1><p>请使用项目负责人单独给你的个人访问码。</p><label>个人访问码<input type="password" name="code" required autocomplete="off"></label>${submit('进入项目')}</form></main>`
}
async function load(reset=false){
  const data=await api()
  if(!reset && s?.revision===data.revision) return
  if(!reset && (modal.open||page==='ai'||page==='settings'||document.activeElement.matches('input,textarea,select'))){
    if(!stale) notice('项目有新资料，刷新后查看')
    stale=true
    return
  }
  if(!busy){s=data;stale=false;paint()}
}
function paint(){
  const me=member(s.me), p=s.project
  app.innerHTML=`<div class="shell"><aside>
    <div class="brand"><img width="35" src="/mark.svg" alt=""><b>同知</b><small>CoKnow</small></div>
    <div class="project"><div>当前项目</div><strong>${esc(p.name)}</strong><small>${ver(p)}</small></div>
    <nav>${Object.entries(links).map(([key,label])=>btn(label,'nav',page===key?'current':'',key,key)).join('')}</nav>
    <div class="side-end">
      <div class="mode">${icon(s.demo?'play':'lock',15)}${s.demo?'本机演示 · 模拟数据':'小组试用 · 独立身份'}</div>
      ${s.demo?btn('重置演示','reset','plain','reset'):btn('退出项目','logout','plain','swap')}
      <div class="account">${avatar(s.me)}<div><strong>${user(s.me)}</strong><small>${esc(me.role)}</small></div>
      ${s.demo?`<button title="切换成员" aria-label="切换成员" class="plain" data-act="switch">${icon('swap')}</button>`:''}</div>
    </div></aside>
    <div class="main"><header><div class="crumb">${icon('folder',17)} <span>${esc(p.name)}</span> ${icon('right',15)} <b>${links[page]}</b></div>
      <div class="actions"><button class="plain" title="刷新项目" aria-label="刷新项目" data-act="refresh">${icon('sync',16)}</button>
        <button class="faces" data-act="members" aria-label="查看成员">${s.members.map(m=>avatar(m.id)).join('')}</button>
        ${btn('添加资料','add','primary','plus')}
      </div></header>
      <main>${({home:dashboard,folder:library,ai:privateAI,settings})[page]()}</main>
    </div></div>`
}
function title(sub,side=''){
  return `<div class="spread intro"><div><h1>${links[page]}</h1><p>${esc(sub)}</p></div>${side}</div>`
}
function dashboard(){
  const p=s.project, complete=s.tasks.length && s.tasks.every(n=>n.status==='accepted')
  const pending=s.tasks.filter(n=>n.status!=='accepted')
  const script=s.conflicts.find(x=>x.kind==='script')
  const question=!p.rule&&p.question&&['jia','bing'].includes(s.me)
  const waiting=pending.some(n=>n.kind==='video'&&(!n.candidate||n.status==='rejected'))
  const head=complete?'本次交接已完成':s.canStart?'开场可以先录':pending.some(n=>n.status==='recheck')?'交接条件有变化':pending.some(n=>n.candidate)?'有材料等你核对':pending.length?'还在等合适的材料':'暂时没有待接手的资料'
  const sub=complete?'已按用途确认可用。最终作品仍需团队验看。':s.canStart?'开场内容已定，允许分段录制。'+(waiting?'第二段还缺连续录屏。':'录制前请核对第二段画面。'):waiting?'暂未找到合适的录屏，请核对录制条件。':pending.length?'先检查来源和版本，再决定是否够用。':'分享讲解稿，或写下你需要的材料。'
  const recent=[...s.items].reverse().slice(0,3)
  return title(p.goal||p.name,`<span class="build">${ver(p)} <i></i> ${p.split?'可分段录制':'未允许分段'}</span>`)+
    `<section class="hero"><div><div class="eyeline">${icon('ai',17)} 同知建议</div><h2>${head}</h2><p>${sub}</p>
      ${btn('查看依据','why','explain','link')}</div><img src="/art.svg" alt=""></section>
      <div class="grid"><div class="stack"><section class="panel handoffs">
        <div class="spread"><h2>我的交接 <small>${s.tasks.length-pending.length} / ${s.tasks.length} 已确认</small></h2>${btn('新增需求','need','plain','plus')}</div>
        ${s.tasks.map((n,i)=>`<div class="task"><div class="line">${tag(n.kind)}<div class="grow"><strong>${esc(n.title)}</strong><small>${esc(n.query)}${kinds[n.kind]}</small></div><span class="status ${n.status}">${status[n.status]}</span></div>
          <div class="taskfoot"><span>${n.candidate?icon('link',14)+' '+user(n.candidate.owner)+' · '+ver(n.candidate):icon('clock',14)+' 暂无匹配的'+kinds[n.kind]}</span>
          ${n.candidate?btn(n.status==='accepted'?'查看确认':'核对'+kinds[n.kind],'review','outline','',i):btn('查看需求','detail','outline','',i)}</div></div>`).join('')||'<p class="empty">还没有需要你接手的材料</p>'}
        ${s.demo&&waiting&&s.me==='ding'?`<div class="demo-line"><span>演示操作</span>${btn('模拟录屏到达','sample','plain','play')}</div>`:''}
      </section>
      <section class="panel"><div class="spread"><h2>最近资料</h2>${btn('查看全部','nav','plain','right','folder')}</div>
        ${recent.map(fileRow).join('')||'<p class="empty">目前没有可见资料</p>'}</section>
      </div><div class="stack">
        ${s.feedback.length?`<section class="panel"><h2>队友的反馈</h2>${s.feedback.slice(-3).reverse().map(r=>`<div class="sent"><small>${user(r.owner)} · ${esc(s.items.find(i=>i.id===r.item).title)} · ${status[r.result]}</small><p>${esc(r.reason)}</p></div>`).join('')}</section>`:''}
        ${s.opportunity?`<section class="panel"><h2>提前准备录屏</h2><p>${user(s.opportunity.owner)}提到会跑审批流程。如果计划仍然有效，且数据适合公开演示，可以请对方顺手录下全过程。</p>${btn('查看计划','file','plain','right',s.opportunity.id)}</section>`:''}
        ${question?questionBox():''}
        ${s.conflicts.map(c=>`<section class="panel issue"><div class="eyeline">${icon('alert',16)} 需要核对</div>
          <h2>${c.kind==='script'?'旁白与报名规则不一致':'测试与报名规则不一致'}</h2>
          <div class="compare"><small>${esc(c.item.title)} · ${ver(c.item)}</small><p>${esc(c.line)}。</p></div>
          <div class="compare good"><small>当前规则 · ${esc(p.version)}</small><p>${esc(p.rule)}</p></div>
          ${c.kind==='script'?btn('核对旁白','script','primary','',c.item.id):btn('查看实测记录','file','outline','',c.item.id)}</section>`).join('')}
        ${!script&&s.tasks.length?`<section class="panel"><h2>讲解稿核对</h2><p>${p.rule?'当前未发现明确的占位冲突。请人工确认其余表述。':'当前规则还未确定。'}</p></section>`:''}
        <section class="panel"><div class="spread"><h2>交付依据</h2>${ver(p)}</div>
        <small>负责人确认的规则</small><p class="evidence">${esc(p.rule||'负责人尚未确认')}</p>
        <div class="testline">${icon(s.testResult==='consistent'?'check':'test',17)} ${({consistent:'同一程序包的测试结果一致',unknown:'暂无可比对的测试结果',conflict:'测试结果存在差异'})[s.testResult]}</div>
        ${btn('查看项目条件','nav','plain','right','settings')}</section>
      </div></div>`
}
function fileRow(i){
  return `<button class="file-row" data-act="file" data-key="${esc(i.id)}">${tag(i.kind)}<span class="grow"><strong>${esc(i.title)}</strong><small>${user(i.owner)} · ${ver(i)} · ${i.to==='all'?'项目共享':'定向分享'}</small></span>${icon('right',16)}</button>`
}
function questionBox(){
  const answers=Object.entries(s.answers)
  return `<section class="panel"><h2>独立核对</h2><p>${esc(s.project.question)}</p>${answers.length===2?answers.map(([id,v])=>`<p>${user(id)} · ${esc(v)}</p>`).join('')+'<small>请负责人根据讨论结果确认规则。</small>':answers.length?'<small>等对方独立回答后再对照。</small>':`<form data-do="answer">${field('我的判断','answer')}${submit('提交判断')}</form>`}</section>`
}
function library(){
  return title('这里仅显示你有权查看的资料。',btn(watcher?'停止同步':'同步目录','watch','outline','sync'))+
    `<section class="panel"><label class="search">${icon('search')}<input type="search" id="search" placeholder="搜索文件名、正文或分享人" aria-label="搜索资料"></label>
    <div id="results">${results('')}</div></section>`
}
function results(q){
  return [...s.items].reverse().filter(i=>[i.title,i.content,member(i.owner).name,i.purpose].join(' ').toLowerCase().includes(q.toLowerCase())).map(fileRow).join('')||'<p class="empty">没有找到相符资料</p>'
}
function privateAI(){
  return title('先在个人空间整理想法，只发送你确认过的片段。')+`<div class="grid"><section class="panel">
    <h2>从个人对话中摘录</h2><p>可粘贴 Codex 等工具的一段工作结果。默认只在当前页面按关键词选一句，离开即清空。</p>
    <form data-do="preview">
    ${area('个人 AI 片段','raw','','例如，刚才讨论的接口调整可能影响后端同学。',true)}
    <div class="actions">${btn('提取候选','excerpt','outline','ai')}${config.model?btn('交给本地模型提炼','model','plain'):''}</div>
    <hr>${area('拟共享内容','content','','核对措辞，删掉不适合分享的细节。')}
    ${select('接收人','to',{'':'请选择一位成员',...recipients()},'')}
    ${field('用途','purpose','','例如，核对 V2 接口返回值')}
    ${submit('预览共享')}</form></section>
    <div class="stack"><section class="panel"><div class="eyeline">${icon('lock')} 共享边界</div>
    <p>接收人只会看到预览中的摘录、用途、分享人和适用版本。摘录会作为建议保存，不能直接改变正式规则。</p>
    <small>${config.model?'仅在你单独同意后，所选原文才会交给项目主机的本地模型。':'当前未启用模型，也没有连接你的个人 AI 账号。'}</small></section>
    <section class="panel"><h2>我的定向分享</h2>${s.items.filter(i=>i.kind==='note'&&i.owner===s.me).reverse().map(i=>`<div class="sent"><small>给 ${user(i.to)} · ${esc(i.purpose)}</small><p>${esc(i.content)}</p>${btn('撤回分享','remove','plain','',i.id)}</div>`).join('')||'<p>还没有发送过摘录</p>'}</section></div></div>`
}
function settings(){
  const p=s.project
  return title('项目负责人确认交付条件，每位成员可以修改自己的显示名称。')+
    `<div class="grid"><section class="panel"><h2>本次交付</h2><form data-do="project">
    <fieldset ${s.me==='jia'?'':'disabled'}>
    ${field('项目名称','name',p.name)}${field('交付目标','goal',p.goal,'本周需要完成什么？',true)}
    <div class="two">${field('适用版本','version',p.version)}${field('程序包编号','build',p.build,'可空',true)}</div>
    ${area('当前规则','rule',p.rule,'规则尚未确定时留空',true)}
    ${field('待澄清的问题','question',p.question,'规则为空时由负责人和测试分别作答',true)}
    <label class="inline"><input type="checkbox" name="split" ${p.split?'checked':''}>允许分段录制</label>
    </fieldset>${s.me==='jia'?submit('保存项目设置'):'<small>仅项目负责人可以变更条件。</small>'}</form></section>
    <div class="stack"><section class="panel"><h2>我的资料</h2><form data-do="profile">${field('显示名称','name',member(s.me).name)}${submit('更新名称','outline')}</form></section>
    <section class="panel"><h2>项目成员</h2>${s.members.map(m=>`<div class="person">${avatar(m.id)} ${esc(m.name)}<small>${esc(m.role)}</small></div>`).join('')}</section>
    <section class="panel"><h2>判断范围</h2><p>文字匹配根据标题、版本、程序包和关键词给出候选。目前只核对报名占位的明确表述与特定余量记录。图片、视频和 PDF 由人验看。</p></section></div></div>`
}
function addPopup(){
  const p=s.project
  popup('添加资料',`<label class="upload">选取文件或直接填写文字<input type="file" id="upload" accept=".txt,.md,.docx,.png,.jpg,.jpeg,.webp,.mp4,.webm,.pdf"></label>
    <small>TXT、Markdown、DOCX 只导入正文。图片、录屏、PDF 按原文件分享，限 12 MB。</small>
    ${field('标题','title','','例如，报名流程连续录屏')}
    <div class="two">${select('资料类型','kind',Object.fromEntries(Object.entries(kinds).filter(([k])=>k!=='note')),'text')}${select('共享范围','to',{all:'全体项目成员',...recipients()},'all')}</div>
    ${area('正文或说明','content','','讲解稿中可写「答辩 PPT 需要待审核页面截图。」',true)}
    <div class="two">${field('版本','version',p.version)}${field('程序包编号','build',p.build,'可空',true)}</div><small>版本和程序包默认为当前值。请核对实际来源后再分享。</small>${foot('分享给项目')}`,'add')
}
function taskPopup(n){
  popup(n.title,`<section class="quote">${esc(n.sourceLine||n.query)}<small>${ver(n)} · ${n.origin?'从你的讲解稿提取':'你添加的需求'}</small></section>
    <p>需要${kinds[n.kind]}，尚未找到内容和版本相符的材料。你可以向队友定向说明缺项。</p>
    ${select('接收人','to',recipients(),s.me==='yi'?'bing':'yi')}
    ${area('将发出的内容','content','为了'+n.title+'，请补充'+n.query+kinds[n.kind]+'。')}
    <input name="purpose" type="hidden" value="${esc(n.title)}">
    ${foot('确认发送',n.origin?btn('修改讲解稿','script','plain','',n.origin):btn('取消这项需求','cancel-need','plain','',n.id))}`,'request')
}
async function previewFile(i){
  if(!i.attachment)return
  const target=$('#attachment')
  const r=await fetch('/api/file/'+i.id,{headers:headers()})
  if(!r.ok)throw Error('附件已不可用')
  const file=await r.blob()
  if(target!==$('#attachment'))return
  blob=URL.createObjectURL(file)
  target.innerHTML=(file.type.startsWith('image')?`<img alt="共享图片" src="${blob}">`:file.type.startsWith('video')?`<video controls src="${blob}"></video>`:'')+`<a href="${blob}" download="${esc(i.title)}">下载附件</a>`
}
function display(i){
  return `<small>${user(i.owner)} · ${ver(i)} · ${i.to==='all'?'项目全员':'定向给 '+user(i.to)}</small>
    ${i.purpose?`<strong>${esc(i.purpose)}</strong>`:''}
    <section class="quote">${esc(i.content||'见附件')}</section>
    <div id="attachment">${i.attachment?'正在载入附件…':i.sample||i.content.includes('【模拟素材】')?'<small>演示文字样本，无真实附件。</small>':''}</div>`
}
async function filePopup(i,n){
  if(n) {
    popup('核对'+kinds[n.kind],`<p>${esc(n.title)} · ${esc(n.query)}${kinds[n.kind]}</p><h3>${esc(i.title)}</h3>${display(i)}
      ${n.status==='recheck'?'<p class="warning">之前确认过此材料，相关规则已变。请重新核对用途。</p>':''}
      ${n.previous?`<small>上次反馈 · ${status[n.previous.result]} ${esc(n.previous.reason)}</small>`:''}
      <small>请实际验看后再确认。此选择只对这个用途有效。</small>
      ${field('核对备注','reason','','例如，还缺审核通过的画面',true)}
      ${i.owner!==s.me?`<label class="inline"><input type="checkbox" name="notify">将本次判断和备注发给分享人（${user(i.owner)}）</label>`:''}
      <footer>${btn('需要补充','decision','plain','','rejected')}${n.status==='accepted'?'':btn('仅标为收到','decision','outline','','received')}${btn('确认够用','decision','primary','check','accepted')}</footer>`)
    modal.querySelector('form').dataset.target=n.id
  } else popup(i.title,display(i)+`<footer>${i.owner===s.me?btn('撤回分享','remove','plain','',i.id):''}${i.owner===s.me&&i.kind==='script'?btn('修改讲解稿','script','outline','',i.id):''}${btn('关闭资料','close','primary')}</footer>`)
  await previewFile(i)
}
function reviewScript(i){
  const c=s.conflicts.find(x=>x.item.id===i.id)
  popup(c?'核对旁白':'修改讲解稿',`<input type="hidden" name="id" value="${esc(i.id)}"><small>${esc(i.title)} · ${ver(i)} · ${i.to==='all'?'项目全员':'发给 '+user(i.to)}</small>
    <div class="quote">当前规则 · ${esc(s.project.rule||'未确定')}</div>
    ${c?btn('采用当前规则','adopt','outline','swap',i.id):''}
    ${area('讲解稿全文','content',i.content)}<small>保存将更新你已分享的文字稿，受众保持不变。请核对上下文。</small>${foot('保存讲解稿')}`,'edit')
}
function showWhy(){
  const mine=s.items.filter(i=>i.owner===s.me && i.kind==='script' && i.version===s.project.version)
  popup('建议依据',`<div class="quote">${esc(s.project.goal)} · ${ver(s.project)}<br>${s.project.split?'项目允许分段录制':'项目未明确允许分段录制'}</div>
  ${mine.map(i=>`<div><h3>${esc(i.title)}</h3><p class="quote">${esc(i.content)}</p></div>`).join('')}
  <p>根据可见的文字、资料类型、版本及关键词查找候选。当前仍有 ${s.tasks.filter(n=>n.status!=='accepted').length} 项用途未经你确认。</p>
  <small>默认采用本地规则。找不到候选不代表队友没有做。</small>${btn('了解了','close','outline')}`)
}
function people(switching=false){
  popup(switching?'切换成员':'项目成员',s.members.map(m=>switching?btn(m.name+' · '+m.role,'switch-to',m.id===s.me?'primary':'outline','',m.id):`<div class="person">${avatar(m.id)} ${esc(m.name)} <small>${esc(m.role)}</small></div>`).join('')+
    (s.demo?'<small>本机演示可以自由扮演成员，请勿放入私人资料。</small>':''))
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
    case 'nav':
      if(stale)await load(true)
      page=k;paint();window.scrollTo(0,0);break
    case 'close':close();if(stale)await load(true);break
    case 'refresh':await load(true);notice('已刷新');break
    case 'logout': watcher=null;delete sessionStorage.access;showLogin();break
    case 'members':people();break
    case 'switch':people(true);break
    case 'switch-to':
      watcher=null;sessionStorage.demoUser=k;close();page='home';await load(true);break
    case 'why':showWhy();break
    case 'need':popup('新增需求',`<small>为自己补充一项用途。只有你能看到这项需求。</small>
      ${field('拿来做什么','title','','例如，实验报告第三节')}
      ${select('所需类型','kind',{image:'截图',video:'录屏',text:'文字资料'},'image')}
      ${field('匹配关键词','query','','例如，性能测试')}
      <label class="inline"><input type="checkbox" name="watch">规则变化时提醒我复查</label>${foot('添加需求')}`,'need');break
    case 'script':reviewScript(i);break
    case 'adopt':{
      const c=s.conflicts.find(x=>x.item.id===i.id)
      const box=modal.querySelector('textarea')
      const prefix=c.line.match(/^.*[：:]/)?.[0]||''
      box.value=box.value.replace(c.line,prefix+s.project.rule.replace(/。$/,''))
      box.focus();break
    }
    case 'file':await filePopup(i);break
    case 'add':addPopup();break
    case 'watch':await chooseSync();break
    case 'review':await filePopup(s.tasks[k].candidate,s.tasks[k]);break
    case 'detail':taskPopup(s.tasks[k]);break
    case 'cancel-need':await change({type:'cancel',id:k},'已取消');break
    case 'decision':{
      const task=s.tasks.find(n=>n.id===modal.querySelector('form').dataset.target)
      await change({type:'review',id:task.id,item:task.candidate.id,result:k,reason:modal.querySelector('input[name=reason]').value,
        notify:modal.querySelector('input[name=notify]')?.checked},'已记录你的判断')
      break
    }
    case 'sample':await change({type:'sample'},'苏禾已补充模拟录屏，请按实际用途核对');break
    case 'excerpt':{
      const line=excerpt($('[name=raw]').value)
      if(!line)throw Error('请先粘贴一段个人工作结果')
      $('[name=content]').value=line;notice('已选取候选句，请检查敏感信息');break
    }
    case 'model':popup('授权本次提炼',`<p>仅本次将输入片段传到项目主机，由主机上的本地模型处理。主机维护者可能接触原文。提炼结果仍需你的确认。</p>${foot('同意本次处理')}`,'model');break
    case 'remove':
      popup('撤回分享',`<input type="hidden" name="id" value="${i.id}"><p>撤回「${esc(i.title)}」后，相关成员无法再从项目读取它。已下载或转存的副本无法收回。</p>${foot('确认撤回')}`,'remove');break
    case 'reset':popup('重置演示',`<p>本机样例和添加的演示资料将恢复到初始状态。小组试用项目不受影响。</p>${foot('确认重置')}`,'reset');break
  }
}
async function send(form){
  if(busy)return
  const type=form.dataset.do
  const values=Object.fromEntries(new FormData(form))
  switch(type){
    case 'login':sessionStorage.access=values.code.trim();page='home';await load(true);return
    case 'project':await change({type,changes:{...values,split:!!values.split}},'已更新项目条件');return
    case 'need':await change({type,...values,watch:!!values.watch},'已添加');return
    case 'preview':popup('共享预览',`<p>你刚才讨论的调整可能影响${user(values.to)}，是否将这项变更同步给对方？</p>
      <small>接收人 · ${user(values.to)} · ${ver(s.project)}</small>
      <strong>用途 · ${esc(values.purpose)}</strong><div class="quote">${esc(values.content)}</div>
      <small>仅发送以上摘录、用途、分享人和适用版本，不附带个人原文。</small>${foot('确认发送',btn('返回修改','close','outline'))}`,'share');return
    case 'share':
    case 'request':{
      const {content,purpose,to}=type==='share'?Object.fromEntries(new FormData(app.querySelector('form'))):values
      await change({type:'add',item:{kind:type==='share'?'note':'text',title:(type==='share'?'个人 AI 建议':'材料请求')+' · '+purpose,
        content,to,purpose,version:s.project.version,build:s.project.build}},'已定向发送')
      return
    }
    case 'model':{
      const content=$('[name=raw]').value
      notice('等待本地模型…')
      const data=await api('/api/suggest',{content,consent:true})
      if(!modal.open || modal.querySelector('form').dataset.do!=='model')return
      close();$('[name=content]').value=data.suggestion;return
    }
    case 'add':
      await change({type,item:values,file:shareInput},'资料已分享','folder');return
    case 'watch':
      watcher=pendingDir;pendingDir=null;close();paint();await syncFolder();return
    case 'reset':
      watcher=null;sessionStorage.demoUser='ding'
      s=await api();await change({type},'演示已重置','home');return
    case 'remove':
    case 'answer':
    case 'edit':
    case 'profile':await change({type,...values},type==='remove'?'已撤回':'已保存');return
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]')
  if(b)action(b.dataset.act,b.dataset.key).catch(warn)
})
document.addEventListener('submit',e=>{e.preventDefault();send(e.target).catch(warn)})
document.addEventListener('input',e=>{if(e.target.id==='search')$('#results').innerHTML=results(e.target.value)})
document.addEventListener('change',async e=>{
  if(e.target.id!=='upload'||!e.target.files[0])return
  const f=e.target.form
  const file=e.target.files[0]
  f.elements.kind.value=file.type.startsWith('image/')?'image':file.type.startsWith('video/')?'video':guessKind(file.name)
  const send=f.querySelector('[type=submit]')
  send.disabled=true
  shareInput=null
  try{
    const data=await parseFile(file)
    if(!f.isConnected || e.target.files[0]!==file)return
    for(const k of ['title','content']) f.elements[k].value=data[k]
    shareInput=data.file
  }catch(err){e.target.value='';warn(err)}
  finally{send.disabled=false}
})
try {
  config=await (await fetch('/api/config')).json()
  if(config.demo||sessionStorage.access)await load(true)
  else showLogin()
  setInterval(()=>{if(s&&!busy&&!scanning&&!document.hidden&&!stale)load().catch(warn)},5500)
  setInterval(syncFolder,15000)
}catch(e){warn(e)}
