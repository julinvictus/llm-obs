import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["dd-trace", "openai"],
};

export default nextConfig;
