import {documentResponse} from "@/lib/document";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export function GET(){return documentResponse("index.html")}
