import path from 'path'
import type { NextConfig } from 'next'
import { getSecurityHeaders } from './lib/csp'

// Check if we're in build mode to skip data collection
const isBuild = process.env.NODE_ENV === 'production' && process.argv.includes('build');

const nextConfig: NextConfig = {
  // Transpile packages from monorepo
  transpilePackages: [
    '@radio-app/app',
    // Add any other workspace packages that need transpiling
  ],
  reactStrictMode: true,

  // El build falla ante errores de tipos (apps/next y packages/app están en 0)
  typescript: {
    ignoreBuildErrors: false,
  },
  // Skip linting during builds
  eslint: {
    ignoreDuringBuilds: true, // Skip ESLint during builds
  },

  // Configure output file tracing for monorepo (moved from experimental)
  // This helps Vercel correctly trace and include files from workspace packages
  outputFileTracingRoot: path.join(__dirname, '../../'),

  // Experimental features
  experimental: {
    // Let Next.js use optimal settings for build
    // Removed artificial restrictions that were causing build crashes
  },

  // CRITICAL: Increase timeout for page generation to prevent worker crashes
  staticPageGenerationTimeout: 180, // 3 minutes (increased from 120)

  // CRITICAL: Use standalone output for optimal Vercel deployment
  // This creates a minimal production build
  output: 'standalone',

  // Webpack configuration to resolve path aliases
  webpack: (config: any, { isServer }: { isServer: boolean }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname),
    };

    // Exclude React Native from bundle
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        'react-native$': 'react-native-web',
      };
    }

    // Optimize build for serverless
    if (isServer) {
      config.optimization = {
        ...config.optimization,
        moduleIds: 'named',
      };

      // Don't bundle react-native on server
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push('react-native');
      }

      // Let webpack use default optimizations for better performance
      // Removed artificial restrictions (runtimeChunk/splitChunks = false)
    }

    return config;
  },

  // Performance optimizations for Vercel free tier
  compress: true, // Enable gzip compression
  poweredByHeader: false, // Remove X-Powered-By header

  // Production optimizations
  productionBrowserSourceMaps: false, // Disable source maps in production to save space

  images: {
    // Los logos de las emisoras vienen de miles de hosts distintos: optimizarlos agotaba las
    // 5000 transformaciones gratis del mes y además dejaba /_next/image como proxy abierto
    // (remotePatterns '**'). Se sirven tal cual; son favicons pequeños.
    unoptimized: true,
  },
  env: {
    // Tell the app we're in build mode to skip data fetching
    IS_BUILD_TIME: isBuild ? 'true' : 'false',
  },

  // Permanent redirects
  async redirects() {
    return [
      // Consolidar la ruta client-side (legacy, mala para SEO) en la canónica
      // server-rendered /radio/[id]. permanent => 308 (equivalente SEO a 301).
      {
        source: '/:locale(es|en|fr|de)/stations/:id',
        destination: '/:locale/radio/:id',
        permanent: true,
      },
      // El blog solo existe en español: en/fr/de servían el mismo texto como duplicado.
      // La regla exacta va primero: con :path* vacío el destino quedaba "/es/blog/" y
      // generaba un segundo salto por la barra final.
      {
        source: '/:locale(en|fr|de)/blog',
        destination: '/es/blog',
        permanent: true,
      },
      {
        source: '/:locale(en|fr|de)/blog/:path+',
        destination: '/es/blog/:path+',
        permanent: true,
      },
      // La página de la DMCA pasó a ser "Derechos de autor"
      {
        source: '/:locale(es|en|fr|de)/dmca',
        destination: '/:locale/copyright',
        permanent: true,
      },
      // /genres nunca existió; el índice de géneros y países vive en /radio-online.
      {
        source: '/:locale(es|en|fr|de)/genres',
        destination: '/:locale/radio-online',
        permanent: true,
      },
    ]
  },

  // Security Headers (incluida la CSP, estática). Antes los ponía el middleware con un nonce por
  // petición, lo que obligaba a renderizar cada página en cada visita.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: Object.entries(getSecurityHeaders()).map(([key, value]) => ({ key, value })),
      },
    ]
  },
}

export default nextConfig
