import screen from './screen.json'
export function GET(){
 return new Response(screen,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}})
}
