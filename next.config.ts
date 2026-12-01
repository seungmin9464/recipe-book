import type { NextConfig } from "next";
const nextConfig: NextConfig = { output: "export", trailingSlash: true, basePath: "/recipe-book", images: { unoptimized: true }, reactStrictMode: true };
export default nextConfig;
