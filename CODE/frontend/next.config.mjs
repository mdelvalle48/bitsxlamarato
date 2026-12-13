/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const backendPort = process.env.BACKEND_PORT || '3005'
    return [
      {
        source: '/backend-api/:path*',
        destination: `http://127.0.0.1:${backendPort}/api/:path*`,
      },
    ]
  },
}

export default nextConfig
