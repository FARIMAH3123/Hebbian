import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@napi-rs/canvas", "mysql2", "pdfjs-dist"],
};

export default nextConfig;
