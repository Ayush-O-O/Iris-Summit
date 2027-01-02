import QRCode from 'qrcode-terminal/vendor/QRCode/index.js'
import level from 'qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel.js'

export function verificationQR(reference){
 const qr=new QRCode(-1,level.M)
 qr.addData('https://irissummit.online/verify#'+encodeURIComponent(reference))
 qr.make()
 const canvas=document.createElement('canvas'),n=qr.getModuleCount()
 canvas.width=canvas.height=(n+8)*8
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='white'
 ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.fillStyle='#1e1e24'
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*8,(y+4)*8,8,8)
 return canvas
}
