import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "*.amazonaws.com",
      },
    ],
  },
  async rewrites() {
    return {
      afterFiles: [
        {
          source: "/uploads/:folder/:filename",
          destination: "/api/uploads/:folder/:filename",
        },
      ],
    };
  },
};

export default nextConfig;
