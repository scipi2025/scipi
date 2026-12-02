import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "https",
        hostname: "mdsobiarvfjbrhkppnfr.supabase.co",
      },
    ],
  },
  async redirects() {
    return [
      // Single login page for admins and platform users
      { source: "/account/login", destination: "/login", permanent: false },
      // sriid.com is often blocked or flagged on hospital networks: send every visit to scipi.ro
      {
        source: "/:path*",
        has: [{ type: "host", value: "(www\\.)?sriid\\.com" }],
        destination: "https://scipi.ro/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
