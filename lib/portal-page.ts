import screens from "../frontend/private/screens.json"
export function portalPage(portal:keyof typeof screens){
 return new Response(screens[portal],{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}})
}
