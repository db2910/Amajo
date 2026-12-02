import type { NextConfig } from "next";
import { getPublicEnv } from "./src/lib/env/public";
import { getServerEnv } from "./src/lib/env/server";

const { NEXT_PUBLIC_SUPABASE_URL } = getPublicEnv();
getServerEnv();

// Only approved images in this project's public bucket may be optimized remotely.
const remotePatterns = NEXT_PUBLIC_SUPABASE_URL
  ? [
      new URL(
        `${NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/media-public/**`,
      ),
    ]
  : [];

const config: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default config;
