import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  ...(process.env.IRIS_AMPLIFY_BUILD === "1" ? {output:"standalone" as const} : {}),
  outputFileTracingIncludes: { "/*": ["./site/*.html"] },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'none'" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ...(process.env.NODE_ENV==="production" ? [{key:"Strict-Transport-Security",value:"max-age=31536000; includeSubDomains"}]:[])
      ]
    }];
  }
};
export default config;
