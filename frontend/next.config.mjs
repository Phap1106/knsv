/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => ({
  distDir: phase === 'phase-development-server' ? '.next-dev' : '.next',
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
});

export default nextConfig;
