/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  images: {
    // Listing photos are uploaded to Supabase Storage and served from a
    // project-specific *.supabase.co subdomain — wildcarded so this works
    // across projects/environments without hardcoding one hostname.
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' }],
  },
}
module.exports = nextConfig
