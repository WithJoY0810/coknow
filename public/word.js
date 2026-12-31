// Only read the DOCX main document. Limit both compressed input and inflated XML.
export async function wordXml(buffer){
  const v=new DataView(buffer), u16=i=>v.getUint16(i,true), u32=i=>v.getUint32(i,true)
  const bytes=new Uint8Array(buffer)
  let end=bytes.length-22
  while(end>=0 && end>=bytes.length-65557 && u32(end)!==0x06054b50)end--
  if(end<0||end<bytes.length-65557)throw Error('请使用未加密的 DOCX')
  let offset=u32(end+16)
  for(let count=u16(end+10);count>0;count--){
    if(u32(offset)!==0x02014b50)break
    const len=u16(offset+28), start=offset+46
    const name=new TextDecoder().decode(bytes.subarray(start,start+len))
    if(name==='word/document.xml'){
      const local=u32(offset+42), kind=u16(offset+10)
      if(u32(local)!==0x04034b50 || (u16(offset+8)&1) || u32(offset+24)>4000000)break
      const data=local+30+u16(local+26)+u16(local+28)
      const raw=bytes.subarray(data,data+u32(offset+20))
      if(kind===0 && raw.length===u32(offset+24))return raw
      if(kind!==8)break
      const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
      const result=new Uint8Array(u32(offset+24))
      let index=0
      for(;;){
        const {done,value}=await reader.read()
        if(done)break
        if(index+value.length>result.length){await reader.cancel();throw Error('文档长度异常')}
        result.set(value,index)
        index+=value.length
      }
      if(index===result.length)return result
      break
    }
    offset=start+len+u16(offset+30)+u16(offset+32)
  }
  throw Error('无法读取 DOCX，请改用文本或 Markdown')
}
