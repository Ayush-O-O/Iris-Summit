import React from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {writeFileSync} from "node:fs"
import {Staff} from "./Staff"
import {Admin} from "./Admin"
import {Activation} from "./Activation"
import {Recovery} from "./Recovery"
import {ExecutiveBoard} from "./ExecutiveBoard"
import {Ambassador} from "./Ambassador"

// Only empty login and workspace layouts are rendered here. The controller
// fetches the signed-in user's data after server-side authorization.
const screens = [
  ["staff", "Staff workspace | IRIS Summit", <Staff/>],
  ["admin", "Secretariat | IRIS Summit", <Admin/>],
  ["activate", "Activate your account | IRIS Summit", <Activation/>],
  ["recover", "Recover your account | IRIS Summit", <Recovery/>],
  ["chair-scoring", "Executive Board | IRIS Summit", <ExecutiveBoard/>],
  ["ambassador", "Campus Ambassador | IRIS Summit", <Ambassador/>],
] as const
const portals:Record<string,string>={}
for(const [route,title,screen] of screens){
 const script=route==="staff"||route==="admin"?route:"portal"
 const html='<!doctype html>'+renderToStaticMarkup(<html lang="en"><head>
  <meta charSet="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="robots" content="noindex,nofollow"/><meta name="referrer" content="no-referrer"/>
  {route!=="admin"&&<meta httpEquiv="Content-Security-Policy" content="default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;connect-src 'self';object-src 'none';base-uri 'none';form-action 'none'"/>}
  <title>{title}</title>
  <link rel="stylesheet" href={route==="admin"?"/admin.css":"/oc/staff.css"}/>
  <script type="module" src={"/iris-ui/"+script+".js"}/>
 </head><body data-portal={route}>{screen}</body></html>)
 if(route==="admin")writeFileSync("site/admin.html",html)
 else if(route==="staff")writeFileSync("app/staff/screen.json",JSON.stringify(html))
 else portals[route]=html
}
writeFileSync("frontend/private/screens.json",JSON.stringify(portals))
