export const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

export function emailLayout({origin, support, heading, content, button, after, notice}) {
  const portal = escape(origin + '/portal?mode=activate')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#FAF8F5;color:#1E1E24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F5"><tr><td align="center" style="padding:20px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:536px;background:#FFFFFF;border:1px solid #E9DFD8;border-radius:12px">
<tr><td style="padding:18px 22px;border-bottom:1px solid #E9DFD8">
<a href="${escape(origin)}/" style="text-decoration:none;color:#692D3A;font:bold 23px Georgia,serif"><img width="42" height="42" src="${escape(origin)}/iris-icon.png" alt="" style="vertical-align:middle;border:0;margin-right:10px">IRIS Summit</a>
</td></tr>
<tr><td style="padding:24px 22px;font:16px/1.55 Arial,sans-serif;color:#1E1E24;overflow-wrap:anywhere">
<h1 style="margin:0 0 16px;font:normal 28px/1.2 Georgia,serif;color:#692D3A">${escape(heading)}</h1>
${content}
<p style="margin:22px 0 14px"><a href="${portal}" style="display:inline-block;padding:13px 22px;background:#783647;color:#FFFFFF;border-radius:7px;font:bold 16px Arial,sans-serif;text-decoration:none">${escape(button)}</a></p>
${after}
<p style="margin:18px 0 0;font:14px/1.5 Arial,sans-serif;color:#5D5255">${escape(notice)}</p>
</td></tr>
<tr><td style="padding:18px 22px;background:#F7E7CE;color:#493539;font:14px/1.6 Arial,sans-serif;border-radius:0 0 12px 12px">
Need help? <a href="mailto:${escape(support)}" style="color:#692D3A">${escape(support)}</a><br>
<a href="${escape(origin)}/portal" style="color:#692D3A">${escape(new URL(origin).hostname)}/portal</a>
</td></tr></table></td></tr></table></body></html>`
}
