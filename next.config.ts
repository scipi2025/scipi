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
    ];
  },
};

export default nextConfig;
