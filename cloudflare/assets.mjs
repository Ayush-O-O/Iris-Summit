import {cp,rm} from 'node:fs/promises'
await rm('dist',{force:true,recursive:true})
await cp('public','dist',{recursive:true})
await cp('site','dist',{recursive:true})
