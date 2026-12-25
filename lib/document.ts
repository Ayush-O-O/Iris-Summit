import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {createHash} from "node:crypto";
export const docs=["index.html","event-01.html","committees.html","admin.html","teams.html"] as const;
export type Doc=typeof docs[number];
export async function documentResponse(file:Doc){
 let html=await readFile(join(process.cwd(),"site",file),"utf8");
 // Upgrade the existing team links without replacing any customized homepage markup.
 if(file==="index.html")html=html.replace(/<button\s+data-info="Secretariat &(?:amp;)? Teams"[^>]*>([\s\S]*?)<\/button>/g,'<a href="/teams">$1</a>');
 // Preserve inline SVG, layout, inline CSS, page-level scripts and the ink transition.
 // Hash inline scripts for each document. Styles remain inline for the original animations.
 const hashes=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
 .filter(m=>m[1].trim()).map(m=>"'sha256-"+createHash("sha256").update(m[1].replace(/\r\n/g,"\n")).digest("base64")+"'");
 const csp=["default-src 'self'","script-src 'self' "+hashes.join(" "),"style-src 'self' 'unsafe-inline'","img-src 'self' data:","connect-src 'self'","object-src 'none'","base-uri 'none'","frame-ancestors 'none'","form-action 'none'"].join("; ");
 return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":csp,"Cache-Control":file==="admin.html"?"private, no-store":"no-cache",...(file==="admin.html"?{"X-Robots-Tag":"noindex, nofollow"}:{})}});
}
