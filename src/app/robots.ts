import { MetadataRoute } from 'next'
 
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/dashboard',
        '/inventory',
        '/history',
        '/staff',
        '/reports',
        '/generate-reports',
        '/login',
        '/customers',
        '/testimonials'
      ],
    },
    sitemap: 'https://hadrico.ph/sitemap.xml',
  }
}
