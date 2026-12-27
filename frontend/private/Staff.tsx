import React from "react"
export function Staff(){
 return <>
<header className="topbar">
 <a className="brand" href="/"><img src="/assets/logo.webp" alt=""/><span>IRIS Summit<small>OC &amp; Campus Ambassadors</small></span></a>
 <div className="top-actions"><button className="button outline" id="signout" hidden>Sign out ↗</button></div>
</header>
<main id="login-view" className="auth-shell">
 <div className="auth-intro">
<div className="eyebrow">IRIS SUMMIT / OPERATIONS</div><h1>The work <br/>behind the <br/><em>assembly.</em></h1>
<p>Coordinate event preparations, record your work and stay in touch with the Secretariat.</p>
<div className="auth-rule"></div><small>INDIVIDUAL ACCOUNTS</small></div>
 <section className="auth-card">
 <div id="auth-skeleton" className="skeleton-stack" aria-label="Loading workspace">
<div className="skeleton sk-title"></div>
<div className="skeleton sk-line"></div>
<div className="skeleton sk-field"></div>
<div className="skeleton sk-line"></div>
<div className="skeleton sk-field"></div>
<div className="skeleton sk-button"></div></div>
<form id="login" hidden>
 <small className="eyebrow">Staff access</small>
<h2>Sign in</h2>
 <label>Email address<input name="email" type="email" autoComplete="username" required maxLength={254}/></label>
 <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256}/></label>
 <button className="button primary wide">Continue ↗</button>
<p className="muted">Use the account issued by your Secretariat.</p>
 <a href="/activate">Activate an invitation</a>
<p><a href="/recover">Forgot password or invitation not working? ↗</a></p></form>
 <form id="password-change" hidden>
 <small className="eyebrow">Credential reset</small>
<h2>Set your new password</h2>
<p>Your temporary password must be replaced before you can access the workspace.</p>
 <label>New password<input name="password" type="password" minLength={14} maxLength={72} autoComplete="new-password" required/></label>
<label>Confirm password<input name="confirm" type="password" minLength={14} maxLength={72} autoComplete="new-password" required/></label><button className="button primary wide">Change password</button>
 </form>
 <p role="status" id="auth-message" className="message"></p>
 </section>
</main>
<div id="workspace" className="workspace" hidden>
 <aside className="sidebar">
  <div className="sidebar-heading"><span className="avatar" id="avatar"></span>
<div><strong id="member-name"></strong><small id="member-role"></small></div></div>
  <nav aria-label="Workspace modules">
   <button data-view="overview" aria-current="page"><span className="nav-icon">◫</span> Overview</button>
   <button data-view="tasks"><span className="nav-icon">☷</span> Task board</button>
   <button data-view="logs" data-oc-only><span className="nav-icon">◷</span> Work logs</button>
   <button data-view="attendance" data-oc-only><span className="nav-icon">✓</span> Attendance</button>
   <button data-view="members" data-oc-only><span className="nav-icon">◎</span> Team directory</button>
   <button data-view="export" data-oc-only><span className="nav-icon">↓</span> Data export</button>
  </nav>
  <div className="sidebar-bottom"><a id="secretariat-link" href="/admin" hidden>Secretariat portal ↗</a><a href="/">Public website ↗</a><span>IRIS SUMMIT</span></div>
 </aside>
 <main className="content">
  <div className="context"><span id="work-date"></span><span id="scope"></span></div>
  <div className="page-heading">
<div>
<p className="eyebrow" id="page-kicker">Operations dashboard</p><h1 id="page-title">Staff overview</h1></div><button className="button outline" id="refresh">↻ Refresh</button></div>
  <p id="notice" role="status" className="message"></p>
  <section id="overview" className="view">
   <div className="welcome">
<div>
<h2 id="welcome"></h2>
<p id="welcome-description">Keep your assignments and work records current as the inaugural summit takes shape.</p></div><button className="button primary" data-jump="tasks">Open task board ↗</button></div>
   <section id="ca-referral" className="panel ca-referral" hidden>
<div>
<p className="eyebrow">Campus Ambassador</p>
<h2>Your referral code</h2><strong id="referral-code"></strong>
<p className="muted">Verified referrals and rewards will be available when delegate registration opens.</p></div><button id="copy-referral" type="button" className="button outline">Copy code</button></section>
<div className="metrics"><article><small>OPEN TASKS</small><strong id="metric-open">—</strong><span>Awaiting completion</span></article><article><small>IN PROGRESS</small><strong id="metric-working">—</strong><span>Currently being worked on</span></article><article><small>COMPLETED</small><strong id="metric-done">—</strong><span>Marked as done</span></article><article data-oc-only><small>HOURS / 7 DAYS</small><strong id="metric-hours">—</strong><span>Recorded in your scope</span></article></div>
   <div className="overview-grid">
<section className="panel">
<div className="panel-head">
<h2>Upcoming assignments</h2><button className="text-button" data-jump="tasks">View all ↗</button></div>
<div id="upcoming"></div></section>
<section className="panel" data-oc-only>
<div className="panel-head">
<h2>Work activity</h2><span className="eyebrow">Last 7 dates (IST)</span></div>
<div id="activity" className="activity"></div><button className="text-button" data-jump="logs">Record work hours ↗</button></section></div>
  </section>
  <section id="tasks" className="view" hidden>
   <div className="panel">
<div className="panel-head">
<div>
<h2>Event assignments</h2>
<p className="muted">Update progress and keep notes for the next handover.</p></div><button className="button primary" id="new-task" hidden>+ Assign task</button></div>
    <form id="task-filters" className="filters">
<label>Assignee<select name="assignee" id="assignee-filter"><option value="">All permitted</option></select></label>
<label>Priority<select name="priority"><option value="">All priorities</option><option value="urgent">Urgent</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option></select></label>
<label>Status<select name="status"><option value="">All statuses</option><option value="open">Open</option><option value="working">In progress</option><option value="done">Done</option></select></label><button className="button outline">Apply filters</button></form>
    <div id="task-list" className="kanban"></div>
   </div>
  </section>
  <section id="logs" className="view" hidden>
   <div className="overview-grid">
<section className="panel">
<h2>Record your work</h2>
<p className="muted">Enter your total hours for one IST date. Saving the same date replaces its previous entry.</p>
<form id="log-form" className="stack-form">
<label>Work date<input name="workDate" type="date" required/></label>
<label>Hours worked<input name="hours" type="number" min=".25" max="24" step=".25" required placeholder="2.5"/></label>
<label>Work summary<textarea name="note" maxLength={500} rows={3} placeholder="What did you work on?"></textarea></label><button className="button primary">Save work log ↗</button></form></section>
<section className="panel">
<div className="panel-head">
<h2>Seven-day record</h2><span id="logged-hours" className="eyebrow"></span></div>
<div className="table-wrap"><table><thead><tr><th>Member</th><th>Date</th><th>Hours</th><th>Work summary</th></tr></thead><tbody id="log-rows"></tbody></table></div></section></div>
  </section>
  <section id="attendance" className="view" hidden>
   <div className="panel">
<div className="panel-head">
<div>
<h2>OC attendance</h2>
<p className="muted">Staff attendance records for the last seven IST dates.</p></div></div>
<form id="attendance-form" className="filters" hidden>
<label>Member<select name="member" id="attendance-member" required></select></label>
<label>Work date<input type="date" name="workDate" required/></label>
<label>Attendance<select name="state"><option value="present">Present</option><option value="absent">Absent</option><option value="excused">Excused</option></select></label><button className="button primary">Save attendance</button></form>
<div className="table-wrap"><table><thead><tr><th>Member</th><th>Department</th><th>Date</th><th>Status</th></tr></thead><tbody id="attendance-rows"></tbody></table></div></div>
  </section>
  <section id="members" className="view" hidden>
   <div className="panel">
<div className="panel-head">
<div>
<h2>Team directory</h2>
<p className="muted">IRIS divisions and access within your permitted scope.</p></div><button className="button primary" id="add-member" hidden>+ Add member</button></div>
<div className="table-wrap"><table><thead><tr><th>Name</th><th>Department</th><th>Role</th><th>Access</th><th>Controls</th></tr></thead><tbody id="member-rows"></tbody></table></div></div>
  </section>
  <section id="export" className="view" hidden>
   <div className="panel export-panel">
<h2>Download operational records</h2>
<p className="muted">Exports include only records you are authorised to see. Work logs and attendance support date ranges up to one year. Task exports include all tasks in your scope.</p>
<form id="export-form" className="stack-form">
<label>Dataset<select name="table" id="dataset"><option value="tasks">Task board</option><option value="logs">Work logs</option><option value="attendance">OC attendance</option></select></label>
<div className="filters" id="export-range" hidden>
<label>From<input name="from" type="date"/></label>
<label>To<input name="to" type="date"/></label></div>
<label>Format<select name="format"><option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV (.csv)</option></select></label><button className="button primary">Download report ↓</button></form></div>
  </section>
 </main>
</div>
<dialog id="task-dialog">
<form id="task-form" className="stack-form">
<div className="panel-head">
<h2 id="task-dialog-title">Assign task</h2><button type="button" className="text-button" data-close>✕</button></div>
<label>Task title<input name="title" maxLength={180} required/></label>
<div className="filters">
<label>Assignee<select name="assignee" id="task-assignee" required></select></label>
<label>Priority<select name="priority" defaultValue="normal"><option>low</option><option>normal</option><option>high</option><option>urgent</option></select></label></div>
<label>Due date (optional)<input name="dueDate" type="date"/></label>
<label>Progress notes<textarea name="notes" maxLength={2000} rows={4}></textarea></label><button className="button primary">Save assignment</button>
<p className="message" role="status"></p></form></dialog>
<dialog id="member-dialog">
<form id="member-form" className="stack-form">
<div className="panel-head">
<h2>Add IRIS member</h2><button type="button" className="text-button" data-close>✕</button></div>
<p className="muted">Choose their division and designation. Permissions are assigned on the server.</p>
<label>Email address<input name="email" type="email" required/></label>
<label>Display name<input name="name" required maxLength={100}/></label>
<label>Division<select name="division" id="member-division" defaultValue="usg"><option value="secretariat">Secretariat</option><option value="advisory">Advisory Board</option><option value="usg">USG</option><option value="eb">Executive Board</option><option value="ca">Campus Ambassador</option></select></label>
<label>Designation<input name="designation" id="member-designation" maxLength={80} required list="designation-options"/><datalist id="designation-options"></datalist></label>
<label id="member-department-label">Department / Committee<input name="department" maxLength={80} required list="departments"/><datalist id="departments"></datalist></label>
<p className="muted" id="member-access"></p>
<label>Account setup<select name="invite"><option value="false">Grant an existing confirmed account</option><option value="true">Send email invitation</option></select></label><button className="button primary">Create member access</button>
<p className="message" role="status"></p></form></dialog>
<dialog id="reset-dialog">
<div className="panel-head">
<h2>Reset credentials</h2><button type="button" className="text-button" data-close>✕</button></div>
<p id="reset-copy"></p>
<p className="muted">The member's previous staff sessions will be blocked. Their authenticator remains enrolled. Share the temporary password privately with the verified account owner.</p><button id="reset-confirm" type="button" className="button primary">Issue temporary password</button>
<div id="temp-credential" hidden>
<label>One-time display<textarea id="temp-password" readOnly rows={2}></textarea></label><button type="button" className="button outline" id="copy-password">Copy password</button><small>They must select a new password after signing in.</small></div>
<p className="message" id="reset-message" role="status"></p></dialog>
 </>
}
