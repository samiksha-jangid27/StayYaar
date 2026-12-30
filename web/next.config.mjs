const apiOrigin = process.env.API_ORIGIN || 'http://127.0.0.1:4000';
const nextConfig = {
  output: 'standalone',
  images: {
    formats: ['image/webp'],
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' }],
    minimumCacheTTL: 3600,
  },
  transpilePackages: ['@stayyaar/domain', '@stayyaar/client'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
