import { useEffect, useRef, useState } from 'react'
import { Button } from '../Button.jsx'
import { prefersReducedMotion } from '../../utils/motion.js'

export function ScrollReveal({
  children,
  delayMs = 0,
  className = '',
  as: Component = 'div',
  ...props
}) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(() => prefersReducedMotion())

  useEffect(() => {
    if (visible) return undefined
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      const id = window.requestAnimationFrame(() => setVisible(true))
      return () => window.cancelAnimationFrame(id)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true)
            observer.disconnect()
            break
          }
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [visible])

  return (
    <Component
      ref={ref}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`mkt-reveal ${visible ? 'is-visible' : ''} ${className}`.trim()}
      {...props}
    >
      {children}
    </Component>
  )
}

export function SpotlightBentoCard({
  children,
  className = '',
  onClick,
  as: Component = 'div',
  ...props
}) {
  const cardRef = useRef(null)

  function handlePointerMove(event) {
    const node = cardRef.current
    if (!node) return
    const rect = node.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    node.style.setProperty('--mx', `${x}px`)
    node.style.setProperty('--my', `${y}px`)
  }

  return (
    <Component
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onClick={onClick}
      className={`mkt-spotlight-card ${className}`.trim()}
      {...props}
    >
      {children}
    </Component>
  )
}

export function Tilt3DStage({
  children,
  className = '',
  surfaceClassName = '',
  maxTiltDeg = 5.5,
}) {
  const surfaceRef = useRef(null)
  const rafRef = useRef(0)

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
    }
  }, [])

  function handlePointerMove(event) {
    if (prefersReducedMotion()) return
    const node = surfaceRef.current
    if (!node) return
    const rect = node.getBoundingClientRect()
    const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    const rotateY = (px - 0.5) * (maxTiltDeg * 2)
    const rotateX = (0.5 - py) * (maxTiltDeg * 2)

    if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
    rafRef.current = window.requestAnimationFrame(() => {
      node.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`
      node.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
      node.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
    })
  }

  function handlePointerLeave() {
    const node = surfaceRef.current
    if (!node) return
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
    node.style.transform = 'rotateX(0deg) rotateY(0deg)'
  }

  return (
    <div className={`mkt-tilt-stage ${className}`.trim()}>
      <div
        ref={surfaceRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`mkt-tilt-surface relative ${surfaceClassName}`.trim()}
      >
        <div className="mkt-tilt-glare" aria-hidden="true" />
        {children}
      </div>
    </div>
  )
}

export function MagneticButton({
  children,
  strength = 5,
  wrapperClassName = '',
  ...buttonProps
}) {
  const wrapRef = useRef(null)

  function handlePointerMove(event) {
    if (prefersReducedMotion()) return
    const node = wrapRef.current
    if (!node) return
    const rect = node.getBoundingClientRect()
    const dx = ((event.clientX - rect.left) / rect.width - 0.5) * 2
    const dy = ((event.clientY - rect.top) / rect.height - 0.5) * 2
    node.style.transform = `translate3d(${(dx * strength).toFixed(1)}px, ${(dy * strength).toFixed(1)}px, 0)`
  }

  function handlePointerLeave() {
    const node = wrapRef.current
    if (!node) return
    node.style.transform = 'translate3d(0, 0, 0)'
  }

  return (
    <span
      ref={wrapRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`mkt-magnetic ${wrapperClassName}`.trim()}
    >
      <Button {...buttonProps}>{children}</Button>
    </span>
  )
}

export function KineticWordCycle({ words, intervalMs = 2800, className = '' }) {
  const safeWords = Array.isArray(words) && words.length > 0 ? words : ['operations']
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (safeWords.length <= 1 || prefersReducedMotion()) return undefined
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % safeWords.length)
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [safeWords.length, intervalMs])

  const currentWord = safeWords[index % safeWords.length]

  return (
    <span className={`inline-block align-baseline ${className}`.trim()}>
      <span key={currentWord} className="mkt-word-enter mkt-kinetic-accent">
        {currentWord}
      </span>
    </span>
  )
}

export function AnimatedGhsNumber({ value, className = '' }) {
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : null
  const [displayValue, setDisplayValue] = useState(numericTarget)
  const prevRef = useRef(numericTarget)

  useEffect(() => {
    if (numericTarget === null) {
      prevRef.current = null
      const id = window.requestAnimationFrame(() => setDisplayValue(null))
      return () => window.cancelAnimationFrame(id)
    }
    if (prefersReducedMotion() || prevRef.current === null) {
      prevRef.current = numericTarget
      const id = window.requestAnimationFrame(() => setDisplayValue(numericTarget))
      return () => window.cancelAnimationFrame(id)
    }

    const startVal = prevRef.current
    const delta = numericTarget - startVal
    if (Math.abs(delta) < 0.001) {
      prevRef.current = numericTarget
      return undefined
    }

    const duration = 260
    const startTime = performance.now()
    let rafId = 0

    function tick(now) {
      const elapsed = now - startTime
      const t = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const next = startVal + delta * eased
      prevRef.current = next
      setDisplayValue(next)
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        prevRef.current = numericTarget
        setDisplayValue(numericTarget)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [numericTarget])

  if (displayValue === null) {
    return <span className={`num-tabular ${className}`.trim()}>GHS —</span>
  }

  const formatted = displayValue.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return <span className={`num-tabular ${className}`.trim()}>GHS {formatted}</span>
}

export function ScrollUnfold3D({ children, className = '' }) {
  const wrapRef = useRef(null)
  const innerRef = useRef(null)

  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const wrap = wrapRef.current
    const inner = innerRef.current
    if (!wrap || !inner) return undefined

    const scrollParent =
      wrap.closest('.overflow-y-auto') ||
      (typeof window !== 'undefined' ? window : null)
    if (!scrollParent) return undefined

    let rafId = 0

    function updateTransform() {
      const rect = wrap.getBoundingClientRect()
      const vh = window.innerHeight || 900
      const isNarrow = window.innerWidth < 640
      // Progress 0 when top enters bottom of viewport -> 1 when top reaches upper 35%
      const raw = (vh - rect.top) / (vh * 0.68)
      const progress = Math.max(0, Math.min(1, raw))
      const eased = 1 - Math.pow(1 - progress, 3)
      const rotateX = isNarrow ? 0 : (1 - eased) * 10
      const scale = isNarrow ? 0.985 + eased * 0.015 : 0.955 + eased * 0.045
      const translateY = (1 - eased) * (isNarrow ? 12 : 24)
      inner.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) rotateX(${rotateX.toFixed(2)}deg) scale(${scale.toFixed(4)})`
      inner.style.opacity = `${(0.75 + eased * 0.25).toFixed(3)}`
    }

    function onScroll() {
      if (rafId) window.cancelAnimationFrame(rafId)
      rafId = window.requestAnimationFrame(updateTransform)
    }

    updateTransform()
    scrollParent.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      scrollParent.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <div ref={wrapRef} className={`mkt-scroll-unfold ${className}`.trim()}>
      <div ref={innerRef} className="mkt-scroll-unfold-inner">
        {children}
      </div>
    </div>
  )
}

