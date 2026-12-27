// FILE: app/robots.ts
import { MetadataRoute } from 'next';

const BASE = 'https://kunwaranalytics.in';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        // Allow all standard search engine crawlers
        userAgent: '*',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        // Allow AI/LLM crawlers for GEO (Generative Engine Optimization)
        userAgent: 'GPTBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'ChatGPT-User',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'Claude-Web',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'anthropic-ai',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'Google-Extended',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'PerplexityBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'Bytespider',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'CCBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'ClaudeBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'OAI-SearchBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'Perplexity-User',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'Applebot-Extended',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
      {
        userAgent: 'Meta-ExternalAgent',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin/', '/auth/', '/dashboard'],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  };
}
