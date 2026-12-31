import {spawn} from 'node:child_process'
import {serve} from './local.mjs'
const app=await serve({port:4173,dir:process.env.COKNOW_DATA})
console.log('同知已启动，请保持此窗口打开。关闭服务请按 Ctrl+C。')
console.log(app.url)
if(process.platform==='win32'&&!process.env.COKNOW_PUBLIC_ORIGIN){
  spawn('powershell.exe',['-NoProfile','-Command',"Start-Process 'http://127.0.0.1:4173/'"],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log('请手动打开上方地址'))
}
