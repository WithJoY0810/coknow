// Produce one self-contained Worker with an explicit list of browser assets.
import {readFileSync,writeFileSync,mkdirSync,cpSync,existsSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const assets={}
for(const file of ['index.html','app.js','style.css','art.js','guide-art.js','files.js','evidence.js','word.js','mark.svg','art.svg']){
  const ext=file.split('.').pop()
  const type={js:'text/javascript',html:'text/html',svg:'image/svg+xml',css:'text/css'}[ext]
  assets[file==='index.html'?'/':'/'+file]=[type,read('public/'+file)]
}
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
if(existsSync('.openai/hosting.json'))cpSync('.openai/hosting.json','dist/.openai/hosting.json')
cpSync('drizzle','dist/.openai/drizzle',{recursive:true})
writeFileSync('dist/server/index.js',[
  'const ASSETS='+JSON.stringify(assets),
  read('src/flow.mjs').replaceAll('export function','function'),
  read('worker.mjs').replace(/^import .*$/m,'').replace('export async function handle','async function handle')
].join('\n'))
