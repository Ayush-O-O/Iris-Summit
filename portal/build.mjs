import { build } from 'vite'
await build({
  root: 'frontend/secretariat',
  base: '/portal/',
  build: { outDir: '../../public/portal', emptyOutDir: true },
})
