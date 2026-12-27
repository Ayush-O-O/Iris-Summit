import React from "react"
export function Recovery(){
 return <>
<header className="topbar"><a className="brand" href="/"><img src="/assets/logo.webp" alt=""/><span>IRIS Summit<small>Recover your account</small></span></a><button className="button outline" id="signout" hidden>Sign out ↗</button></header>
<main className="auth-shell">
<div className="auth-intro">
<div className="eyebrow">IRIS SUMMIT</div><h1>Regain your access.</h1>
<p>Request a fresh email code to activate your existing membership or reset your password.</p>
<div className="auth-rule"></div><small>EMAIL VERIFICATION REQUIRED</small></div>
<section className="auth-card">
<h2 id="heading">Account recovery</h2>
<form id="recover-request" className="stack-form">
<label>Registered email<input name="email" type="email" autoComplete="email" maxLength={254} required/></label><button className="button primary">Send recovery code</button>
<p>Already have a recovery code? Enter it below. Use only the newest recovery email.</p></form>
<form id="recover-confirm" className="stack-form">
<label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>
<label>Recovery code<input name="code" type="text" inputMode="numeric" pattern="[0-9]{6,10}" maxLength={10} autoComplete="one-time-code" required/></label>
<label>New password (14+ characters)<input name="password" type="password" minLength={14} maxLength={72} autoComplete="new-password" required/></label>
<label>Repeat password<input name="confirm" type="password" minLength={14} maxLength={72} autoComplete="new-password" required/></label><button className="button primary">Set new password</button></form>
<div id="next" hidden>
<p>Password saved. Sign in to your assigned workspace with your new password.</p></div>
<p><a href="/staff">OC / CA sign in ↗</a> · <a href="/chair-scoring">EB sign in ↗</a></p>
<p className="message" id="message" role="status"></p></section></main>
 </>
}
