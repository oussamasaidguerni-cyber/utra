import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, CheckSquare2, StickyNote, BookOpen, ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAppStore } from '@/stores/app-store'
import { tasksRepository } from '@/core/repositories/tasks'
import { notesRepository } from '@/core/repositories/knowledge'
import { journalRepository } from '@/core/repositories/journal'
import { transactionsRepository } from '@/core/repositories/finance'
import { categoriesRepository } from '@/core/repositories/categories'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { parseAmountToMinor } from '@/lib/money'
import { todayISO } from '@/lib/date'

type Kind = null | 'task' | 'note' | 'journal' | 'expense' | 'income'

const ACTIONS: Array<{ id: Exclude<Kind, null>; label: string; hint: string; icon: typeof CheckSquare2 }> = [
  { id: 'task', label: 'New task', hint: 'Capture something to do', icon: CheckSquare2 },
  { id: 'note', label: 'New note', hint: 'Save a thought or reference', icon: StickyNote },
  { id: 'journal', label: 'Journal entry', hint: 'Write a quick entry', icon: BookOpen },
  { id: 'expense', label: 'Expense', hint: 'Record money out', icon: ArrowDownRight },
  { id: 'income', label: 'Income', hint: 'Record money in', icon: ArrowUpRight },
]

export function QuickCreateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const [kind, setKind] = useState<Kind>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [date, setDate] = useState(todayISO())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { data: financeCategories } = useRepoQuery(
    () => (spaceId ? categoriesRepository.listBySpace(spaceId, 'finance') : Promise.resolve([])),
    [spaceId, kind],
  )

  useEffect(() => {
    if (!open) return
    setKind(null); setTitle(''); setBody(''); setAmount(''); setCategoryId(''); setDate(todayISO()); setError(null)
  }, [open])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  if (!open) return null

  async function submit() {
    if (!workspace || !spaceId) return
    setSaving(true); setError(null)
    try {
      if (kind === 'task') {
        if (!title.trim()) { setError('Title is required.'); return }
        await tasksRepository.create({ workspaceId: workspace.id, spaceId, title: title.trim(), description: body })
        onClose(); navigate('/tasks')
      } else if (kind === 'note') {
        if (!title.trim()) { setError('Title is required.'); return }
        const note = await notesRepository.create({ workspaceId: workspace.id, spaceId, title: title.trim(), content: body })
        onClose(); navigate(`/knowledge/${note.id}`)
      } else if (kind === 'journal') {
        const entry = await journalRepository.create({ workspaceId: workspace.id, spaceId, title: title.trim() || undefined, content: body, date })
        onClose(); navigate(`/journal/${entry.id}`)
      } else if (kind === 'expense' || kind === 'income') {
        const minor = parseAmountToMinor(amount)
        if (minor === null || minor <= 0) { setError('Enter a valid amount.'); return }
        await transactionsRepository.create({ workspaceId: workspace.id, spaceId, type: kind, amountMinor: minor, currency: settings?.currency ?? 'USD', date, categoryId: categoryId || undefined, note: title.trim() || undefined })
        onClose(); navigate('/finance')
      }
      window.dispatchEvent(new CustomEvent('utra:data-changed'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  const titleLabel = kind === 'expense' || kind === 'income' ? 'Note (optional)' : kind === 'journal' ? 'Title (optional)' : 'Title'
  const titlePlaceholder = kind === 'task' ? 'What needs to be done?' : kind === 'note' ? 'Note title' : kind === 'journal' ? 'Entry title' : 'What was this for?'

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Quick create">
      <button className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" aria-label="Close" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 rounded-t-[24px] border-t border-[rgba(255,255,255,0.08)] bg-[#17191D] shadow-[0_-20px_60px_rgba(0,0,0,0.45)]" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}>
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[rgba(255,255,255,0.16)]" />
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
          <div>
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">{kind ? ACTIONS.find((a) => a.id === kind)?.label : 'Quick create'}</h2>
            <p className="mt-1 text-[13px] leading-5 text-[var(--text-secondary)]">{kind ? 'Keep it simple. You can add details later.' : 'Capture something without losing your place.'}</p>
          </div>
          <button onClick={onClose} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(255,255,255,0.06)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[72vh] overflow-y-auto px-5 pb-5">
          {!kind ? (
            <div className="overflow-hidden rounded-[16px] border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.03)]">
              {ACTIONS.map((action, idx) => {
                const Icon = action.icon
                return (
                  <button key={action.id} onClick={() => { try { navigator.vibrate?.(10) } catch {}; setKind(action.id) }} className={cn("flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[rgba(255,255,255,0.04)] active:bg-[rgba(255,255,255,0.06)]", idx > 0 && "border-t border-[rgba(255,255,255,0.06)]")}>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[rgba(255,255,255,0.05)] text-[var(--text-secondary)]"><Icon size={18} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-medium text-[var(--text)]">{action.label}</div>
                      <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">{action.hint}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {(kind === 'expense' || kind === 'income') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Amount</label>
                    <Input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" inputMode="decimal" autoFocus />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Date</label>
                    <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                  </div>
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">{titleLabel}</label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={titlePlaceholder} autoFocus={!(kind === 'expense' || kind === 'income')} />
              </div>
              {(kind === 'task' || kind === 'note' || kind === 'journal') && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">{kind === 'task' ? 'Description (optional)' : kind === 'note' ? 'Content' : 'Entry'}</label>
                  <TextArea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[120px]" placeholder={kind === 'journal' ? 'Write a few lines...' : 'Optional details...'} />
                </div>
              )}
              {kind === 'journal' && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Date</label>
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
              )}
              {(kind === 'expense' || kind === 'income') && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category (optional)</label>
                  <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                    <option value="">No category</option>
                    {(financeCategories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </div>
              )}
              {error ? <p className="text-[12px] text-[#E7A0A0]">{error}</p> : null}
              <div className="flex gap-2 pt-1">
                <Button variant="ghost" onClick={() => setKind(null)}>Back</Button>
                <Button variant="primary" className="flex-1" onClick={() => void submit()} disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
