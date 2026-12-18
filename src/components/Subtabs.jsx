import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from './Icons.jsx'

export function Subtabs({
  tabs,
  activeId,
  onChange,
  ariaLabel = 'Sections',
  className = '',
  scrollable = false,
}) {
  const barRef = useRef(null)
  const buttonRefs = useRef({})
  const hoverTimerRef = useRef(null)
  const scrollIntervalRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const [glideStyle, setGlideStyle] = useState({
    opacity: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    ready: false,
  })

  const updateScrollArrows = useCallback(() => {
    if (!scrollable || !barRef.current) {
      setCanScrollLeft(false)
      setCanScrollRight(false)
      return
    }
    const el = barRef.current
    setCanScrollLeft(el.scrollLeft > 2)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
  }, [scrollable])

  const updateGlide = useCallback(() => {
    const activeButton = buttonRefs.current[activeId]
    if (!activeButton || activeButton.offsetWidth === 0) {
      setGlideStyle((prev) => ({ ...prev, opacity: 0, ready: false }))
      return
    }
    setGlideStyle((prev) => ({
      opacity: 1,
      width: activeButton.offsetWidth,
      height: activeButton.offsetHeight,
      x: activeButton.offsetLeft,
      y: activeButton.offsetTop,
      ready: prev.ready || true,
    }))
  }, [activeId])

  useLayoutEffect(() => {
    updateGlide()
    updateScrollArrows()
    const handleResize = () => {
      updateGlide()
      updateScrollArrows()
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [updateGlide, updateScrollArrows, tabs])

  useEffect(() => {
    if (!scrollable || !barRef.current) return
    const activeButton = buttonRefs.current[activeId]
    if (activeButton && typeof activeButton.scrollIntoView === 'function') {
      activeButton.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
    }
  }, [scrollable, activeId])

  const stopHoverAutoScroll = useCallback(() => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    if (scrollIntervalRef.current) {
      window.clearInterval(scrollIntervalRef.current)
      scrollIntervalRef.current = null
    }
  }, [])

  const startHoverAutoScroll = useCallback(
    (direction) => {
      stopHoverAutoScroll()
      hoverTimerRef.current = window.setTimeout(() => {
        scrollIntervalRef.current = window.setInterval(() => {
          if (!barRef.current) return
          barRef.current.scrollLeft += direction * 6
          updateScrollArrows()
        }, 16)
      }, 2000)
    },
    [stopHoverAutoScroll, updateScrollArrows],
  )

  useEffect(() => () => stopHoverAutoScroll(), [stopHoverAutoScroll])

  const tabBar = (
    <div
      ref={barRef}
      onScroll={scrollable ? updateScrollArrows : undefined}
      className={`subtab-bar ${
        scrollable
          ? '!flex-nowrap overflow-x-auto no-scrollbar whitespace-nowrap flex-1 min-w-0'
          : ''
      } ${className}`.trim()}
      role="tablist"
      aria-label={ariaLabel}
    >
      <span
        className="tab-glide"
        aria-hidden="true"
        style={{
          opacity: glideStyle.opacity,
          width: `${glideStyle.width}px`,
          height: `${glideStyle.height}px`,
          transform: `translate(${glideStyle.x}px, ${glideStyle.y}px)`,
        }}
      />
      {tabs.map((tab) => {
        const isActive = tab.id === activeId
        return (
          <button
            key={tab.id}
            ref={(el) => {
              if (el) {
                buttonRefs.current[tab.id] = el
              } else {
                delete buttonRefs.current[tab.id]
              }
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-subtab={tab.id}
            onClick={() => onChange(tab.id)}
            className={`subtab ${scrollable ? 'shrink-0 whitespace-nowrap' : ''} ${
              isActive ? 'is-active' : ''
            }`.trim()}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )

  if (!scrollable) {
    return tabBar
  }

  return (
    <div className="relative flex items-center gap-1.5 w-full max-w-full min-w-0">
      {canScrollLeft ? (
        <button
          type="button"
          aria-label="Scroll tabs left"
          onClick={() => barRef.current?.scrollBy({ left: -220, behavior: 'smooth' })}
          onMouseEnter={() => startHoverAutoScroll(-1)}
          onMouseLeave={stopHoverAutoScroll}
          className="btn-secondary p-1.5 rounded-lg shrink-0 text-sub hover:text-main"
        >
          <ChevronLeftIcon className="w-3.5 h-3.5" />
        </button>
      ) : null}
      {tabBar}
      {canScrollRight ? (
        <button
          type="button"
          aria-label="Scroll tabs right"
          onClick={() => barRef.current?.scrollBy({ left: 220, behavior: 'smooth' })}
          onMouseEnter={() => startHoverAutoScroll(1)}
          onMouseLeave={stopHoverAutoScroll}
          className="btn-secondary p-1.5 rounded-lg shrink-0 text-sub hover:text-main"
        >
          <ChevronRightIcon className="w-3.5 h-3.5" />
        </button>
      ) : null}
    </div>
  )
}
