import { documentResponse, type Doc } from "@/lib/document";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ page: string }> }
) {
  const { page } = await params;

  const pages: Record<string, Doc> = {
    admin: "admin.html",
    committees: "committees.html",
    "event-01": "event-01.html",
  };

  const redirects: Record<string, string> = {
    "index.html": "/",
    "admin.html": "/admin",
    "committees.html": "/committees",
    "event-01.html": "/event-01",
    summit: "/event-01",
  };

  if (Object.hasOwn(redirects, page)) {
    return new Response(null, {
      status: 308,
      headers: {
        Location: redirects[page],
      },
    });
  }

  if (Object.hasOwn(pages, page)) {
    return documentResponse(pages[page]);
  }

  return new Response("Page not found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}