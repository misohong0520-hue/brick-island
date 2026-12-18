// On EC2 Nginx serves the exported game and forwards /api directly to Express.
const exportGame = process.env.BRICK_STATIC_EXPORT === '1'

/** @type {import('next').NextConfig} */
const config = {
  devIndicators: false,
  experimental: { proxyTimeout: 135000 },
  logging: { incomingRequests: { ignore: [/^\/payment(?:\?|$)/, /^\/api\/auth\/callback\//] } },
  outputFileTracingRoot: import.meta.dirname,
  ...(exportGame
    ? { output: 'export' }
    : {
        async rewrites() {
          return [{ source: '/api/:path*', destination: 'http://127.0.0.1:4171/api/:path*' }]
        },
      }),
}
export default config
