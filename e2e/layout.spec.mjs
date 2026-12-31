import {test,expect} from '@playwright/test'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {start} from '../test/host.mjs'

test('交接台 · 侧栏、窄屏、键盘搜索和减少动画',async({page})=>{
  const dir=await mkdtemp(join(tmpdir(),'ck-layout-'))
  const app=await start({dir})
  const button=name=>page.getByRole('button',{name,exact:true})
  try{
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(app.url)
    const current=page.getByRole('navigation').locator('[aria-current=page]')
    await expect(current).toHaveText('交接台')
    await expect(page.locator('.focus')).toHaveCSS('animation-name','none')
    const sidebar=await page.locator('aside').boundingBox()
    expect(sidebar.x+sidebar.width).toBeLessThan((await page.locator('main').boundingBox()).x+1)
    await page.keyboard.press('Control+k')
    await expect(page.locator('#quick-find')).toBeFocused()
    await page.locator('#quick-find').fill('测试')
    await expect(page.locator('#quick-results .file-row').first()).toContainText('测试')
    await page.keyboard.press('Escape')
    for(const width of [1440,1280,900,760,390,320]){
      await page.setViewportSize({width,height:800})
      await expect(button('切换项目')).toBeVisible()
      for(const name of ['项目资料','个人 AI','项目设置','交接台']){
        await button(name).click()
        await expect(current).toHaveText(name)
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      }
    }
    await button('核对旁白').click()
    const dialog=page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  }finally{await app.stop();await rm(dir,{force:true,recursive:true})}
})
