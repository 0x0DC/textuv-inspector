import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e',
  use: {baseURL:'http://127.0.0.1:4317', locale:'it-IT',viewport:{width:1380,height:890}, reducedMotion:'reduce'},
  projects: [
    {name:'chrome',use:{browserName:'chromium',channel:'chrome'}},
    {name:'webkit',use:{browserName:'webkit'}},
    {name:'firefox',use:{browserName:'firefox',launchOptions:process.env.TEXTUV_TEST_HOME?{env:{...process.env,CFFIXED_USER_HOME:process.env.TEXTUV_TEST_HOME} as Record<string,string>}:undefined}}
  ],
  webServer:{command:'npm run preview -- --port 4317 --strictPort --bypass-lock',url:'http://127.0.0.1:4317', reuseExistingServer:false},
  workers:2,
  reporter:'list',
})
