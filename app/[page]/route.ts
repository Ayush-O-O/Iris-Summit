import events from "@/frontend/events.json";
import {documentResponse,docs,type Doc} from "@/lib/document";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{page:string}>}){
 const {page}=await params;
 if(docs.includes(page as Doc))return documentResponse(page as Doc);
 const aliases:Record<string,Doc>={contact:"contact.html","delegate-portal":"delegate-portal.html",fundraiser:"fundraiser.html",sponsorship:"sponsorship.html",about:"about.html","campus-ambassador":"campus-ambassador.html",admin:"admin.html",prism:"event-01.html","iris-prism":"event-01.html",committees:"committees.html","event-01":"event-01.html",summit:"event-01.html"};
 if(page==="events"||(!Object.hasOwn(aliases,page)&&events.some(e=>page==="event-"+e.number)))return documentResponse("events.html");
 if(Object.hasOwn(aliases,page))return documentResponse(aliases[page]);
 return new Response("Page not found",{status:404,headers:{"Content-Type":"text/plain; charset=utf-8"}});
}
