import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['@resvg/resvg-js', 'ffmpeg-static', 'fluent-ffmpeg']
};

export default nextConfig;
