import {campaignEditor} from './campaign-editor.mjs'
import {teamEditor} from './team-editor.mjs'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
const here = path => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  plugins:[campaignEditor(here('..')),teamEditor(here('../public/team'))],
  root:here('./'),
  publicDir:here('../public'),
  server:{host:'127.0.0.1',port:5173,strictPort:true,open:false,proxy:{'/api':'http://127.0.0.1:3000'}},
  build:{
    outDir:here('../public/iris-ui'),emptyOutDir:true,copyPublicDir:false,
    rolldownOptions:{input:{
      main:here('./src/main.tsx'), staff:here('../public/oc/staff.js'),
      admin:here('../public/admin.js'), portal:here('../public/oc/portal.js')
    },output:{entryFileNames:'[name].js'}}
  }
})
