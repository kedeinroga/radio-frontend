import { MetadataRoute } from 'next'

// Estático: se regenera una vez al día
export const revalidate = 86400

// Fichas de emisora (noindex, miles de URLs x 4 idiomas) y búsqueda: no se rastrean. Cada visita
// de un rastreador a estas rutas era un render en el servidor.
const DISALLOW = ['/api/', '/admin/', '/private/', '/*/radio/', '/*/search', '/*/favorites']

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://rradio.online'

/**
 * Robots.txt Configuration
 * Controls search engine crawling behavior
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: DISALLOW,
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: DISALLOW,
      },
      {
        userAgent: 'Bingbot',
        allow: '/',
        disallow: DISALLOW,
        crawlDelay: 1,     // Slight delay for Bing
      },
      {
        userAgent: ['GPTBot', 'ClaudeBot', 'CCBot'],
        allow: '/',
        disallow: DISALLOW,
      }
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  }
}
