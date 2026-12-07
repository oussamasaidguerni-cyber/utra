import { create } from 'zustand'
import { Dialog } from './Dialog'
import { Button } from './Button'

interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'default'
}

interface ConfirmState {
  open: boolean
  options: ConfirmOptions
  resolve: ((value: boolean) => void) | null
  ask: (options: ConfirmOptions) => Promise<boolean>
  close: (value: boolean) => void
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  open: false,
  options: { title: '' },
  resolve: null,
  ask: (options) =>
    new Promise<boolean>((resolve) => {
      // If one is already open, resolve it as false
      const prev = get().resolve
      if (prev) prev(false)
      set({ open: true, options, resolve })
    }),
  close: (value) => {
    const { resolve } = get()
    if (resolve) resolve(value)
    set({ open: false, resolve: null })
  },
}))

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return useConfirmStore.getState().ask(options)
}

export function ConfirmDialogHost() {
  const open = useConfirmStore((s) => s.open)
  const options = useConfirmStore((s) => s.options)
  const close = useConfirmStore((s) => s.close)
  return (
    <Dialog
      open={open}
      onClose={() => close(false)}
      title={options.title}
      description={options.description}
      width="sm"
    >
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => close(false)}>{options.cancelLabel ?? 'Cancel'}</Button>
        <Button variant={options.tone === 'danger' ? 'danger' : 'primary'} onClick={() => close(true)}>
          {options.confirmLabel ?? 'Confirm'}
        </Button>
      </div>
    </Dialog>
  )
}
