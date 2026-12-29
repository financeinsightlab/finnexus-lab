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
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        // Allow AI/LLM crawlers for GEO (Generative Engine Optimization)
        userAgent: 'GPTBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'ChatGPT-User',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'Claude-Web',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'anthropic-ai',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'Google-Extended',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'PerplexityBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'Bytespider',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'CCBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'ClaudeBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'OAI-SearchBot',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'Perplexity-User',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'Applebot-Extended',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
      {
        userAgent: 'Meta-ExternalAgent',
        allow: ['/', '/_next/static/', '/_next/image'],
        disallow: ['/api/', '/_next/', '/admin', '/auth', '/login', '/dashboard', '/account', '/checkout', '/certificates/issued/'],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  };
}
