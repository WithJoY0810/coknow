import {defineConfig} from '@playwright/test'

export default defineConfig({
  reporter:process.env.GITHUB_ACTIONS?[['list'],['github']]:undefined,
  testDir:'./e2e',workers:1,timeout:18000,expect:{timeout:4000},
  use:{channel:process.env.COKNOW_BROWSER||'chrome',viewport:{width:1440,height:960},trace:'retain-on-failure'}
})
