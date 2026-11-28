import type {NextConfig} from "next";
const config: NextConfig = {
  images: {unoptimized: true},
  async rewrites() {
    return [{source: "/flowTesting-core/:path*", destination:
      (process.env.CASE_BACKEND_URL ?? "http://127.0.0.1:39915") + "/:path*"}];
  }
};
export default config;
