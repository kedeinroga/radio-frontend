import { NextRequest, NextResponse } from 'next/server'

/**
 * Supported locales for the application
 * Must match the LocaleCode type in domain layer
 */
const SUPPORTED_LOCALES = ['es', 'en', 'fr', 'de'] as const
const DEFAULT_LOCALE = 'es'

type SupportedLocale = typeof SUPPORTED_LOCALES[number]

/**
 * Extracts the locale from the pathname
 * @param pathname - The URL pathname
 * @returns The locale if found, undefined otherwise
 */
function getLocaleFromPathname(pathname: string): SupportedLocale | undefined {
  const segments = pathname.split('/')
  const potentialLocale = segments[1]

  if (SUPPORTED_LOCALES.includes(potentialLocale as SupportedLocale)) {
    return potentialLocale as SupportedLocale
  }

  return undefined
}

/**
 * Detects the preferred locale from Accept-Language header
 * @param request - The Next.js request object
 * @returns The best matching locale or default locale
 */
function detectLocaleFromHeader(request: NextRequest): SupportedLocale {
  const acceptLanguage = request.headers.get('accept-language')

  if (!acceptLanguage) {
    return DEFAULT_LOCALE
  }

  // Parse Accept-Language header
  // Format: "en-US,en;q=0.9,es;q=0.8,fr;q=0.7"
  const languages = acceptLanguage
    .split(',')
    .map(lang => {
      const [locale, qValue] = lang.trim().split(';')
      const quality = qValue ? parseFloat(qValue.split('=')[1]) : 1.0
      // Extract language code (e.g., "en" from "en-US")
      const code = locale.split('-')[0].toLowerCase()
      return { code, quality }
    })
    .sort((a, b) => b.quality - a.quality)

  // Find the first matching supported locale
  for (const { code } of languages) {
    if (SUPPORTED_LOCALES.includes(code as SupportedLocale)) {
      return code as SupportedLocale
    }
  }

  return DEFAULT_LOCALE
}

/**
 * Checks if a path should be excluded from locale handling
 * @param pathname - The URL pathname
 * @returns true if the path should be excluded
 */
function shouldExcludePath(pathname: string): boolean {
  const excludedPaths = [
    '/_next',
    '/api',
    '/favicon.ico',
    '/robots.txt',
    '/sitemap', // sitemap.xml y sitemap-*.xml (índice y sub-sitemaps) se sirven sin prefijo de locale
    '/ads.txt',        // ads.txt must be served from root without locale prefix
    '/manifest.json',
    '/manifest.webmanifest',  // PWA manifest must be served from root
    '/sw.js',
  ]

  const excludedExtensions = [
    '.ico',
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.svg',
    '.webp',
    '.webmanifest',  // PWA manifest extension
    '.css',
    '.js',
    '.json',
  ]

  // Check if path starts with any excluded path
  if (excludedPaths.some(path => pathname.startsWith(path))) {
    return true
  }

  // Check if path ends with any excluded extension
  if (excludedExtensions.some(ext => pathname.endsWith(ext))) {
    return true
  }

  return false
}

/**
 * Middleware de i18n: solo redirige las rutas sin locale (/ -> /es/, /radio-online -> /es/radio-online).
 *
 * Las rutas que ya traen locale no pasan por aquí (ver matcher): las cabeceras de seguridad y la
 * CSP son estáticas y las pone next.config.ts. Antes el middleware corría en cada visita para
 * generar un nonce, y ese nonce impedía cachear cualquier página.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (shouldExcludePath(pathname) || getLocaleFromPathname(pathname)) {
    return NextResponse.next()
  }

  // 1. Locale guardado en cookie (preferencia del usuario), 2. Accept-Language
  const cookieLocale = request.cookies.get('app-locale')?.value as SupportedLocale | undefined
  const detectedLocale: SupportedLocale =
    cookieLocale && SUPPORTED_LOCALES.includes(cookieLocale)
      ? cookieLocale
      : detectLocaleFromHeader(request)

  const response = NextResponse.redirect(new URL(`/${detectedLocale}${pathname}${search}`, request.url))
  response.cookies.set('app-locale', detectedLocale, {
    maxAge: 60 * 60 * 24 * 365, // 1 year
    path: '/',
    sameSite: 'lax',
  })
  return response
}

export const config = {
  matcher: [
    /*
     * Todo menos: rutas con locale (es|en|fr|de), API, archivos de Next y estáticos.
     */
    '/((?!(?:es|en|fr|de)(?:/|$)|api/|_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|webmanifest|ico|css|js|txt|xml|json)$).*)',
  ],
}
