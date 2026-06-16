/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
  env: {
    NEXT_PUBLIC_HAS_ANTHROPIC: process.env.ANTHROPIC_API_KEY ? "1" : "",
    NEXT_PUBLIC_HAS_MONGODB: process.env.MONGODB_URI ? "1" : "",
  },
};

export default nextConfig;
