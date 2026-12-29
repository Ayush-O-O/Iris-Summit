import { build } from 'vite'
await build({
  root: 'frontend/secretariat',
  base: '/portal/',
  define: {
    'import.meta.env.VITE_IRIS_URL': JSON.stringify(
      process.env.AMPLIFY_BACKEND_URL || '',
    ),
    'import.meta.env.VITE_IRIS_PUBLISHABLE': JSON.stringify(
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || '',
    ),
  },
  build: { outDir: '../../public/portal', emptyOutDir: true },
})
