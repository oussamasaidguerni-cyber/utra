import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

export function useNavigationGestures() {
  const navigate = useNavigate()
  const touch = useRef<{ x: number; y: number; t: number } | null>(null)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return
      const tag = (e.target as HTMLElement | null)?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable
      if (typing) return
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key === 'ArrowLeft') { e.preventDefault(); navigate(-1) }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key === 'ArrowRight') { e.preventDefault(); navigate(1) }
    }

    function onTouchStart(e: TouchEvent) {
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      // edge swipe back: start near left edge
      if (t.clientX <= 24) touch.current = { x: t.clientX, y: t.clientY, t: Date.now() }
      else touch.current = null
    }
    function onTouchEnd(e: TouchEvent) {
      const start = touch.current
      touch.current = null
      if (!start) return
      const t = e.changedTouches[0]
      const dx = t.clientX - start.x
      const dy = Math.abs(t.clientY - start.y)
      const dt = Date.now() - start.t
      if (dx > 70 && dy < 50 && dt < 800) navigate(-1)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [navigate])
}
