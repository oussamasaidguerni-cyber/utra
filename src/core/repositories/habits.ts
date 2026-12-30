import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO, todayISO } from '@/lib/date'
import type { Habit, HabitEntry, HabitType, HabitSchedule } from '@/types'
import { activityRepository } from './activity'

export interface CreateHabitInput {
  workspaceId: string
  spaceId: string
  name: string
  description?: string
  type: HabitType
  target?: number
  unit?: string
  schedule: HabitSchedule
  objectiveId?: string
}

export const habitsRepository = {
  async listBySpace(spaceId: string): Promise<Habit[]> {
    const all = await db.habits.where('spaceId').equals(spaceId).toArray()
    return all.filter((h) => !h.archived).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  },

  async listByWorkspace(workspaceId: string): Promise<Habit[]> {
    const all = await db.habits.where('workspaceId').equals(workspaceId).toArray()
    return all.filter((h) => !h.archived)
  },

  async listByObjective(objectiveId: string): Promise<Habit[]> {
    const all = await db.habits.where('objectiveId').equals(objectiveId).toArray()
    return all.filter((h) => !h.archived)
  },

  async create(input: CreateHabitInput): Promise<Habit> {
    const now = nowISO()
    const habit: Habit = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      objectiveId: input.objectiveId,
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      type: input.type,
      target: input.target ?? (input.type === 'binary' ? 1 : undefined),
      unit: input.unit,
      schedule: input.schedule,
      scheduleVersions: [{ schedule: input.schedule, effectiveDate: now.slice(0, 10) }],
      archived: false,
      createdAt: now,
      updatedAt: now,
    }
    await db.habits.add(habit)
    return habit
  },

  async update(id: string, patch: Partial<Pick<Habit, 'name' | 'description' | 'type' | 'target' | 'unit' | 'schedule' | 'objectiveId' | 'archived'>> & { scheduleEffectiveDate?: string }): Promise<Habit> {
    const existing = await db.habits.get(id)
    if (!existing) throw new Error('Habit not found')
    const next: Habit = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      description: patch.description !== undefined ? (patch.description.trim() || undefined) : existing.description,
      objectiveId: patch.objectiveId !== undefined ? (patch.objectiveId || undefined) : existing.objectiveId,
      updatedAt: nowISO(),
    }

    // Schedule versioning: preserve historical expectations.
    if (patch.schedule) {
      const effectiveDate = patch.scheduleEffectiveDate || todayISO()
      const existingVersions = (existing.scheduleVersions && existing.scheduleVersions.length > 0)
        ? [...existing.scheduleVersions]
        : [{ schedule: existing.schedule, effectiveDate: (existing.createdAt || nowISO()).slice(0, 10) }]
      // If a version already exists for the same effectiveDate, replace it; else append.
      const idx = existingVersions.findIndex((v) => v.effectiveDate === effectiveDate)
      if (idx >= 0) existingVersions[idx] = { schedule: patch.schedule, effectiveDate }
      else existingVersions.push({ schedule: patch.schedule, effectiveDate })
      existingVersions.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate))
      next.schedule = patch.schedule
      next.scheduleVersions = existingVersions
    } else if (!existing.scheduleVersions || existing.scheduleVersions.length === 0) {
      // Lazy backfill for legacy records (no schema migration needed)
      next.scheduleVersions = [{ schedule: existing.schedule, effectiveDate: (existing.createdAt || nowISO()).slice(0, 10) }]
    }

    await db.habits.put(next)
    return next
  },

  async recordEntry(habitId: string, value: number, date = todayISO(), note?: string): Promise<HabitEntry> {
    const habit = await db.habits.get(habitId)
    if (!habit) throw new Error('Habit not found')
    const existing = await db.habitEntries.where('[habitId+date]').equals([habitId, date]).first()
    const now = nowISO()
    if (existing) {
      const next: HabitEntry = { ...existing, value, note: note?.trim() || undefined, updatedAt: now }
      await db.habitEntries.put(next)
      return next
    }
    const entry: HabitEntry = {
      id: createId(),
      habitId,
      date,
      value,
      note: note?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    }
    await db.habitEntries.add(entry)
    await activityRepository.record({
      workspaceId: habit.workspaceId,
      spaceId: habit.spaceId,
      type: 'habit.recorded',
      entityId: habit.id,
      entityType: 'habit',
      meta: { name: habit.name, value },
    })
    return entry
  },

  async skipEntry(habitId: string, date = todayISO(), note?: string): Promise<HabitEntry> {
    return this.recordEntry(habitId, -1, date, note)
  },

  async clearEntry(habitId: string, date = todayISO()): Promise<void> {
    const existing = await db.habitEntries.where('[habitId+date]').equals([habitId, date]).first()
    if (existing) await db.habitEntries.delete(existing.id)
  },

  async getEntriesForDate(habitIds: string[], date: string): Promise<HabitEntry[]> {
    if (habitIds.length === 0) return []
    const entries = await db.habitEntries.where('date').equals(date).toArray()
    return entries.filter((e) => habitIds.includes(e.habitId))
  },

  async listEntries(habitId: string): Promise<HabitEntry[]> {
    return db.habitEntries.where('habitId').equals(habitId).sortBy('date')
  },

  async get(id: string): Promise<Habit | undefined> {
    return db.habits.get(id)
  },

  async remove(id: string): Promise<{ habit: Habit; entries: HabitEntry[] } | null> {
    const habit = await db.habits.get(id)
    if (!habit) return null
    const entries = await db.habitEntries.where('habitId').equals(id).toArray()
    await db.transaction('rw', [db.habits, db.habitEntries], async () => {
      await db.habitEntries.where('habitId').equals(id).delete()
      await db.habits.delete(id)
    })
    return { habit, entries }
  },

  async restore(snapshot: { habit: Habit; entries: HabitEntry[] }): Promise<void> {
    await db.transaction('rw', [db.habits, db.habitEntries], async () => {
      await db.habits.put(snapshot.habit)
      if (snapshot.entries.length > 0) await db.habitEntries.bulkPut(snapshot.entries)
    })
  },
}
