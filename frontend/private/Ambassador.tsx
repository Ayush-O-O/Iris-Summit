import React from "react"
export function Ambassador(){
 return <>
<header className="topbar"><a className="brand" href="/"><img src="/assets/logo.webp" alt=""/><span>IRIS Summit<small>Campus Ambassador</small></span></a><button className="button outline" id="signout" hidden>Sign out ↗</button></header>
<main className="auth-shell">
<div className="auth-intro">
<div className="eyebrow">IRIS SUMMIT</div><h1>Diplomacy begins with a connection.</h1>
<p>Your individual ambassador credentials and referral identity.</p>
<div className="auth-rule"></div><small>INDIVIDUAL ACCOUNTS</small></div>
<section className="auth-card">
<h2 id="heading">Sign in</h2>
<form id="login" className="stack-form">
<label>Email<input name="email" type="email" autoComplete="username" required/></label>
<label>Password<input name="password" type="password" autoComplete="current-password" required/></label><button className="button primary">Sign in ↗</button><a href="/activate">Activate an invitation</a><a href="/recover">Forgot password? ↗</a></form>
<form id="mfa" hidden className="stack-form">
<div id="enroll" hidden>
<p>Scan using your authenticator app.</p><img id="qr" width="180" height="180" alt="Authenticator QR code"/>
<p id="setup-key"></p></div>
<label>Authenticator code<input name="code" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required/></label><button className="button primary">Verify</button></form>
<form id="password-change" hidden className="stack-form">
<label>New password<input name="password" type="password" autoComplete="new-password" minLength={14} maxLength={72} required/></label>
<label>Repeat password<input name="confirm" type="password" autoComplete="new-password" minLength={14} maxLength={72} required/></label><button className="button primary">Replace temporary password</button></form>
<section id="profile" hidden>
<p id="designation" className="eyebrow"></p>
<h2 id="name"></h2>
<p id="department"></p>
<div className="panel"><h3>Personal referral code</h3>
<p id="referral" className="eyebrow"></p><button id="copy" className="button outline">Copy code</button></div>
<p>Verified referral tracking and incentives will be enabled once delegate registration opens.</p></section>
<p className="message" id="message" role="status"></p></section></main>
 </>
}
