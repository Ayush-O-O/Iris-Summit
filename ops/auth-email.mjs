import { emailLayout } from '../portal/api/email-layout.mjs'
console.log(emailLayout({
  origin:'https://irissummit.online', support:'contact@irissummit.online',
  heading:'Your verification code',
  content:`<p>Use this code to activate your IRIS Summit account or reset your password.</p>
    <div dir="ltr" style="padding:16px 4px;text-align:center;font:bold 26px/1.4 monospace;letter-spacing:2px;background:#F7E7CE;color:#692D3A;border-radius:6px">{{ .Token }}</div>
    <p>Enter the code in the portal with the email address you used to request it. Choose a new password and select <b>Verify and continue</b>.</p>`,
  button:'Open the portal',
  after:'Already have the portal open? You can enter the code there.',
  notice:'Never share this code. If you didn’t request it, ignore this email. Your password won’t change.',
}))
