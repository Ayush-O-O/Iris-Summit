// The original HTML documents are served by App Router route handlers.
// This layout is for framework-generated fallback pages only.
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}
