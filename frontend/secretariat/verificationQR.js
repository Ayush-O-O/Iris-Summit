import QRCode from 'qrcode-terminal/vendor/QRCode/index.js'
import level from 'qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel.js'

export function verificationQR(reference){
 return qrCanvas('https://irissummit.online/verify#'+encodeURIComponent(reference))
}

export async function paymentQR(upi,payee){
 const id=upi.trim(),name=payee.trim()
 if(!/^[a-z0-9._-]{2,128}@[a-z0-9.-]{2,64}$/i.test(id))throw Error('Enter a valid UPI ID.')
 if(!name || name.length>80 || /[<>]/.test(name))throw Error('Check the payee name.')
 const canvas=qrCanvas('upi://pay?pa='+encodeURIComponent(id)+'&pn='+encodeURIComponent(name)+'&cu=INR')
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!blob)throw Error('Unable to generate the QR. Please try again.')
 return new File([blob],'payment-qr.png',{type:'image/png'})
}

function qrCanvas(payload){
 const qr=new QRCode(-1,level.M)
 qr.addData(payload)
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
