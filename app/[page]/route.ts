import {documentResponse,docs,type Doc} from "@/lib/document";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{page:string}>}){
 const {page}=await params;
 if(docs.includes(page as Doc))return documentResponse(page as Doc);
 const aliases:Record<string,Doc>={admin:"admin.html",committees:"committees.html","event-01":"event-01.html",summit:"event-01.html"};
 if(Object.hasOwn(aliases,page))return new Response(null,{status:307,headers:{Location:"/"+aliases[page]}});
 return new Response("Page not found",{status:404,headers:{"Content-Type":"text/plain; charset=utf-8"}});
}
