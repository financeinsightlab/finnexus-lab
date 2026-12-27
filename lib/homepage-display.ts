type HomeItem = {
  section: string
  title: string
  subtitle: string | null
  icon: string | null
  link: string | null
  enabled: boolean
}

const videoSectors = new Set(['quick-commerce', 'fintech', 'ev', 'food-delivery', 'd2c', 'edtech', 'healthcare', 'saas'])

export function trackerSlug(link: string | null) {
  const slug = (link ?? '').trim().match(/^(?:https:\/\/(?:www\.)?kunwaranalytics\.in)?\/tracker\/([a-z0-9-]+)\/?$/i)?.[1]
  return slug && videoSectors.has(slug) ? slug : null
}

// Missing configuration uses the original cards. Explicitly disabled cards stay hidden.
export function homeDisplay(items: HomeItem[], hidden: { section: string }[]) {
  const disabled = new Set(hidden.map(row => row.section))
  function cards(section: string) {
    if (disabled.has(section)) return []
    const rows = items.filter(row => row.section === section)
    return rows.length ? rows.filter(row => row.enabled) : undefined
  }
  const heroStats = cards('HERO_STATS')?.map(({ title, subtitle }) => ({ title, subtitle }))
  const trackers = cards('TRACKERS')?.map(row => {
    const slug = trackerSlug(row.link)
    return {
      sector: row.title, metric: row.subtitle ?? '', emoji: row.icon ?? '📊',
      href: slug ? '/tracker/' + slug : '/tracker', value: null, prefix: '', suffix: '', label: '',
    }
  })
  return { disabled, heroStats, trackers }
}
