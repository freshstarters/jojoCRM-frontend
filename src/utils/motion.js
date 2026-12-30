export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function startSmoothViewTransition(updateFn) {
  if (typeof updateFn !== 'function') return
  if (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !prefersReducedMotion()
  ) {
    try {
      const transition = document.startViewTransition(() => {
        updateFn()
      })
      transition?.ready?.catch?.(() => {})
      transition?.updateCallbackDone?.catch?.(() => {})
      transition?.finished?.catch?.(() => {})
      return
    } catch {
      // Fallback cleanly to synchronous update
    }
  }
  updateFn()
}
