import React from "react"
export function Admin(){
 return <>
<header><a href="/"><img src="/assets/logo.webp" alt=""/>IRIS Summit</a><small>Secretariat / Private</small><button hidden id="out">Sign out</button></header>
<main>
<form id="login">
<small>01 / Restricted access</small><h1>Secretariat<br/>sign in</h1>
<label>Email<input type="email" id="email" required autoComplete="username"/></label>
<label>Password<input type="password" id="password" required autoComplete="current-password"/></label>
<button>Sign in ↗</button>
<p>Use your IRIS administrator account.</p>
</form>
<form id="mfa" hidden>
<small>02 / Authenticator verification</small><h1>Verify<br/>your identity</h1>
<div id="mfaSetup" hidden>
<p>Scan this code with your authenticator app and enter its current six-digit code.</p><img id="mfaQR" alt="Authenticator setup QR"/><details><summary>Manual setup key</summary><code id="mfaKey"></code></details></div>
<label>Authenticator code<input id="mfaCode" required pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" maxLength={6}/></label>
<button>Verify ↗</button>
<button type="button" id="mfaBack">Back to sign in</button>
</form>
<p id="notice" role="status"></p>
<div hidden id="desk">
<h1>Summit overview</h1>
<nav><button id="seatTab" aria-pressed="true">Seat counts</button><button id="listTab" aria-pressed="false">Waitlist</button></nav>
<section id="seating">
<h2>Committee seats</h2>
<p>Publish the number filled out of 30. Clear the field and save to hide a count. Public matrices refresh every 30 seconds while open.</p>
<div id="grid"></div>
</section>
<section id="people" hidden>
<h2 id="heading">Waitlist</h2>
<form id="search"><input id="term" aria-label="Search waitlist" placeholder="Name, email or phone" maxLength={90}/><button>Search</button></form>
<p id="matches"></p>
<div className="scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined (IST)</th></tr></thead><tbody id="rows"></tbody></table></div>
<nav><button id="prev">Previous</button><button id="next">Next</button></nav>
</section>
</div>
</main>
 </>
}
