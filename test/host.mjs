import {randomInt} from 'node:crypto'
import {start as startApp} from '../server.mjs'

// Dynamic OS ports can fall on a browser-blocked service port on Windows.
export async function start(options) {
  for(let attempt=0;attempt<12;attempt++){
    try{return await startApp({...options,port:randomInt(21500,30000)})}
    catch(e){if(!['EADDRINUSE','EACCES'].includes(e.code))throw e}
  }
  throw Error('无法分配测试端口')
}
