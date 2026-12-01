import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  serverExternalPackages: ["exceljs"],
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    // This app lives beside another Next.js project. Pin the root so its lockfile and PostCSS config are not used.
    root: path.join(__dirname),
  },
};

export default nextConfig;
