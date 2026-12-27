import React from "react"
export function Activation(){
 return <>
<header className="topbar"><a className="brand" href="/"><img src="/assets/logo.webp" alt=""/><span>IRIS Summit<small>Activate your account</small></span></a><button className="button outline" id="signout" hidden>Sign out ↗</button></header>
<main className="auth-shell">
<div className="auth-intro">
<div className="eyebrow">IRIS SUMMIT</div><h1>Your invitation.</h1>
<p>Enter the code sent to your email and create your own password.</p>
<div className="auth-rule"></div><small>INVITATION REQUIRED</small></div>
<section className="auth-card">
<h2 id="heading">Set up access</h2>
<form id="activate" className="stack-form">
<label>Email<input name="email" type="email" autoComplete="email" required/></label>
<label>Email invitation code<input name="code" inputMode="numeric" pattern="[0-9]{6,10}" maxLength={10} autoComplete="one-time-code" required/></label>
<label>Choose password (14+ characters)<input name="password" type="password" minLength={14} maxLength={72} autoComplete="new-password" required/></label>
<label>Repeat password<input name="confirm" type="password" minLength={14} maxLength={72} autoComplete="new-password" required/></label><button className="button primary">Activate account</button><a href="/recover">Invitation code not working? Recover access ↗</a></form>
<div id="next" hidden>
<p>Account activated. Open your assigned portal and sign in.</p>
<p><a href="/staff">OC / CA workspace</a> · <a href="/chair-scoring">Executive Board</a></p></div>
<p className="message" id="message" role="status"></p></section></main>
 </>
}
