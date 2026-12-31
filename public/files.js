export function guessKind(name){
  if (/脚本|讲解稿|提纲/.test(name)) return 'script'
  if (/测试记录|实测结果/.test(name)) return 'test'
  return 'text'
}
export async function parseFile(file) {
  if(!file.size||file.size>12*1024*1024) throw Error('请选取非空、12 MB 以内的文件')
  const name=file.name
  if(/\.(md|txt|docx)$/i.test(name)) {
    let content=''
    if(/\.docx$/i.test(name)){
      const {wordXml}=await import('./word.js')
      const xml=await wordXml(await file.arrayBuffer())
      if(!xml) throw Error('未读到 Word 正文，或正文过大')
      const doc=new DOMParser().parseFromString(new TextDecoder().decode(xml),'application/xml')
      content=Array.from(doc.getElementsByTagNameNS('*','p'),p=>
        Array.from(p.getElementsByTagNameNS('*','t'),n=>n.textContent).join('')).join('\n')
    } else content=await file.text()
    if(!content.trim()||content.length>32000) throw Error('请选取 1 至 32000 字的正文')
    return {title:name,kind:guessKind(name),content}
  }
  const office={pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',csv:'text/csv',zip:'application/zip'}
  const mime=office[name.split('.').pop().toLowerCase()]||file.type
  if(![...Object.values(office),'image/png','image/jpeg','image/webp','video/mp4','video/webm','application/pdf'].includes(mime)) throw Error('无法读取此格式')
  const data=await new Promise((ok,fail)=>{
    const r=new FileReader()
    r.onload=()=>ok(r.result.split(',')[1])
    r.onerror=()=>fail(Error('附件读取失败'))
    r.readAsDataURL(file)
  })
  return {title:name,content:'',kind:mime.startsWith('image')?'image':mime.startsWith('video')?'video':'text',
    file:{mime,data}}
}
export function excerptChoice(content){
  const lines=content.split(/[\n。！？]/).map(s=>s.trim()).filter(Boolean)
  const keyword=/改为|调整|建议|确认|决定|需要|计划|接口|变更|影响/
  const line=lines.findLast(s=>keyword.test(s))||lines.at(-1)||''
  return {content:line.slice(0,500),keyword:line.match(keyword)?.[0]||'',truncated:line.length>500}
}
export function excerpt(content){
  return excerptChoice(content).content
}
export async function scan(directory) {
  const entries=[]
  for await(const [name,handle] of directory.entries()){
    if(handle.kind!=='file'||!/^[^.~].*\.(txt|md)$/i.test(name)) continue
    if(entries.length>=20) throw Error('试用版限专用目录顶层 20 份 TXT 或 Markdown 文件')
    entries.push(await parseFile(await handle.getFile()))
  }
  return entries
}
