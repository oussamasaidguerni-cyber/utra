import { db } from '@/core/database/db'
import { nowISO } from '@/lib/date'
import type { AppSettings } from '@/types'

export const settingsRepository = {
  async get(): Promise<AppSettings | undefined> {
    return db.settings.get('app')
  },

  async update(patch: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
    const current = await db.settings.get('app')
    if (!current) throw new Error('Settings not initialized')
    const next: AppSettings = {
      ...current,
      ...patch,
      id: 'app',
      updatedAt: nowISO(),
    }
    await db.settings.put(next)
    return next
  },
}
