import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {connect} from 'node:net'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {serve} from '../local.mjs'
import {start} from './host.mjs'

for(const [label,open] of [['工作空间',serve],['旧版示例',start]]){
  test(label+'关闭时释放浏览器预连接',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'coknow-stop-'))
    const app=await open({port:0,dir,publicOrigin:''})
    const socket=connect({port:Number(new URL(app.url).port),host:'127.0.0.1'})
    let stopped,timer
    try{
      await once(socket,'connect')
      stopped=app.stop()
      const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1500)})
      assert.equal(await Promise.race([stopped.then(()=>true),timeout]),true)
    }finally{
      clearTimeout(timer)
      socket.destroy()
      await (stopped||app.stop())
      await rm(dir,{recursive:true,force:true})
    }
  })
}
