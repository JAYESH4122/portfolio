import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A project panel grows into its page: see "Page change" in globals.css.
  experimental: { viewTransition: true },
};

export default nextConfig;
