import { useEffect } from 'react'
import { useAppStore } from '@/stores/app-store'

const ACCENTS: Record<string, string> = {
  champagne: '#C9B89B',
  sand: '#D8C9A8',
  sage: '#91AA96',
  slate: '#9AA7B5',
  rose: '#C7A0A0',
}

export function AppearanceApplier() {
  const settings = useAppStore((s) => s.settings)

  useEffect(() => {
    const root = document.documentElement
    const theme = settings?.theme ?? 'dark'
    root.dataset.theme = theme
    root.style.colorScheme = theme === 'light' ? 'light' : 'dark'

    // light theme overrides (simple, keeps dark as default)
    if (theme === 'light') {
      root.style.setProperty('--bg', '#F6F5F2')
      root.style.setProperty('--bg-secondary', '#EFEEEA')
      root.style.setProperty('--surface', '#FFFFFF')
      root.style.setProperty('--surface-2', '#F3F2EE')
      root.style.setProperty('--surface-hover', '#ECEAE6')
      root.style.setProperty('--surface-glass', 'rgba(255,255,255,0.78)')
      root.style.setProperty('--border', '#D8D6D1')
      root.style.setProperty('--border-subtle', '#E3E1DC')
      root.style.setProperty('--text', '#1A1B1C')
      root.style.setProperty('--text-secondary', '#5E6165')
      root.style.setProperty('--text-muted', '#7A7E83')
      root.style.setProperty('--primary', '#1A1B1C')
      root.style.setProperty('--primary-fg', '#F6F5F2')
    } else {
      // reset to defaults by removing inline overrides (CSS :root holds dark defaults)
      ;['--bg','--bg-secondary','--surface','--surface-2','--surface-hover','--surface-glass','--border','--border-subtle','--text','--text-secondary','--text-muted','--primary','--primary-fg'].forEach((k) => root.style.removeProperty(k))
    }

    const accent = (settings as any)?.accent || 'champagne'
    const accentHex = ACCENTS[accent] || accent || '#C9B89B'
    root.style.setProperty('--accent', accentHex)
    root.style.setProperty('--champagne', accentHex)
    root.style.setProperty('--accent-soft', accentHex + '24')

    const density = (settings as any)?.density || 'comfortable'
    const densityMap = { compact: '0.92', comfortable: '1', spacious: '1.08' } as const
    root.style.setProperty('--density', densityMap[density as keyof typeof densityMap] || '1')
    root.style.fontSize = density === 'compact' ? '15px' : density === 'spacious' ? '17px' : '16px'

    const radius = (settings as any)?.radius || 'soft'
    const radiusMap = {
      sharp: ['2px','4px','6px','8px'],
      soft: ['6px','10px','14px','20px'],
      rounded: ['10px','16px','22px','28px'],
    } as const
    const r = radiusMap[radius as keyof typeof radiusMap] || radiusMap.soft
    root.style.setProperty('--radius-sm', r[0])
    root.style.setProperty('--radius-md', r[1])
    root.style.setProperty('--radius-lg', r[2])
    root.style.setProperty('--radius-xl', r[3])

    const fontScale = Number((settings as any)?.fontScale || 1)
    if (fontScale && fontScale !== 1) root.style.setProperty('--font-scale', String(fontScale))
    else root.style.removeProperty('--font-scale')

    const reduced = settings?.reducedMotion ?? 'system'
    root.dataset.reducedMotion = reduced
  }, [settings])

  return null
}
