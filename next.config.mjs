/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // These packages read native binaries / font files from node_modules at runtime,
  // so they must not be bundled by webpack.
  serverExternalPackages: ['sharp', 'opentype.js', '@prisma/client'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
