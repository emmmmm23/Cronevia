import {defineConfig} from '@playwright/test'
import base from './playwright.scrapbook.config'
export default defineConfig({...base,testMatch:['notebook-tools.spec.ts'],outputDir:'./test-results/notebook',use:{...base.use,baseURL:'http://127.0.0.1:5179'},webServer:{command:'npm run dev -- --host 127.0.0.1 --port 5179 --strictPort',url:'http://127.0.0.1:5179',reuseExistingServer:true}})
