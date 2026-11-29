const apiOrigin = process.env.API_ORIGIN || "http://127.0.0.1:4000";
const nextConfig = {
  transpilePackages: ["@stayyaar/domain", "@stayyaar/client"],
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
