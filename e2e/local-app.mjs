import {test as base,expect} from '@playwright/test'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtemp,rm} from 'node:fs/promises'
import {serve} from '../local.mjs'

// Every test gets a fresh SQLite database. Separate contexts keep accounts isolated.
export const test=base.extend({
  suggest:[null,{option:true}],
  site:async({suggest},use)=>{
    const dir=await mkdtemp(join(tmpdir(),'coknow-real-'))
    const app=await serve({port:0,dir,publicOrigin:'',suggest})
    try{await use(app.url)}
    finally{await app.stop();await rm(dir,{force:true,recursive:true})}
  }
})
export {expect}
export const button=(page,name)=>page.getByRole('button',{name,exact:true})
export const click=(page,name)=>button(page,name).click()
export const field=(page,name)=>page.getByLabel(name,{exact:true})
// Check the first viewport before any click on this screen. Playwright clicks
// scroll off-screen buttons into view, which can otherwise mask a regression.
export async function onFirstScreen(page,name){
  const action=button(page,name)
  await expect(action).toBeVisible()
  const bounds=await action.evaluate(element=>{
    const {left,right,top,bottom}=element.getBoundingClientRect()
    const center=document.elementFromPoint((left+right)/2,(top+bottom)/2)
    return {scrollY,inside:top>=0&&bottom<=innerHeight&&left>=0&&right<=innerWidth,
      reachable:element.contains(center),top,bottom,left,right}
  })
  expect(bounds,name).toMatchObject({scrollY:0,inside:true,reachable:true})
}
export async function register(page,url,name){
  await page.goto(url)
  await click(page,'第一次使用，注册账号')
  await field(page,'用户名').fill(name)
  await field(page,'密码').fill('local-testing-only')
  await click(page,'注册并进入')
  await expect(button(page,'开始创建')).toBeVisible()
}
export async function create(page,title='课程设计',rule=''){
  await click(page,'开始创建')
  await field(page,'项目名称').fill(title)
  if(rule){
    await page.locator('dialog summary').click()
    await field(page,'核对规则').fill(rule)
  }
  await click(page,'创建项目')
  await expect(button(page,'切换项目')).toHaveText(title)
}
export async function invite(page){
  await click(page,'邀请队友')
  await click(page,'生成邀请码')
  const code=await field(page,'项目邀请码').inputValue()
  await click(page,'关闭')
  return code
}
export async function joinTeam(page,code,role='组员'){
  await click(page,'加入项目')
  await field(page,'项目邀请码').fill(code)
  await field(page,'负责内容').fill(role)
  await click(page,'确认加入')
  await expect(button(page,'切换项目')).toBeVisible()
}
export async function addText(page,title,content,kind='text',to='private'){
  await click(page,'添加资料')
  await field(page,'标题').fill(title)
  await field(page,'正文或说明').fill(content)
  await field(page,'资料类型').selectOption(kind)
  await field(page,'共享范围').selectOption(to)
  await click(page,'保存资料')
  await expect(page.getByRole('dialog')).not.toBeVisible()
}
