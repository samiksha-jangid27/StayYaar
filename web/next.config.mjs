const apiOrigin = process.env.API_ORIGIN || 'http://127.0.0.1:4000';
if (process.env.NETLIFY && !process.env.API_ORIGIN?.startsWith('https://'))
  throw new Error('Set API_ORIGIN to the HTTPS Render API URL before deploying to Netlify');
const nextConfig = {
  output: 'standalone',
  images: {
    formats: ['image/webp'],
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' }],
    minimumCacheTTL: 3600,
  },
  transpilePackages: ['@stayyaar/domain', '@stayyaar/client'],
  async headers() {
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
