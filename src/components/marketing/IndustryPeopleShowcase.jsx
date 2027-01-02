import { useState } from 'react'
import { Button } from '../Button.jsx'
import { ArrowRightIcon } from '../Icons.jsx'
import { PROFESSION_STORIES } from '../../utils/marketingMedia.js'

export function IndustryPeopleShowcase({
  variant = 'expanding',
  onSelectPack,
  isAuthenticated = false,
}) {
  const [activeId, setActiveId] = useState('healthcare')

  if (variant === 'strip') {
    const stripStories = PROFESSION_STORIES.slice(0, 4)
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stripStories.map((story) => (
          <article
            key={story.id}
            className="mkt-photo-card aspect-[4/5] flex flex-col justify-between p-4"
          >
            <img
              src={story.image}
              alt={story.imageAlt}
              loading="eager"
              decoding="async"
              className={`mkt-photo-img ${story.focalClass}`}
            />
            <div className="mkt-photo-scrim" aria-hidden="true" />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="mkt-photo-pill">{story.eyebrow}</span>
            </div>

            <div className="relative z-10 space-y-2.5 text-white">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold tracking-tight leading-snug text-white">
                  {story.title}
                </h3>
                <p className="text-[11px] text-slate-200/90 leading-relaxed line-clamp-3">
                  {story.summary}
                </p>
              </div>

              <div className="flex flex-wrap gap-1">
                {story.tables.slice(0, 3).map((tbl) => (
                  <span key={tbl} className="mkt-photo-pill !text-[10px] !py-0.5 !px-2">
                    {tbl}
                  </span>
                ))}
              </div>

              {onSelectPack ? (
                <button
                  type="button"
                  onClick={() => onSelectPack(story.packKey)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-white hover:underline underline-offset-2 pt-0.5 cursor-pointer"
                >
                  <span>
                    {isAuthenticated ? 'Inspect pack' : 'Start with this pack'}
                  </span>
                  <ArrowRightIcon className="w-3 h-3" />
                </button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    )
  }

  return (
    <div className="mkt-expand-gallery" role="list" aria-label="Professionals using jojoCRM across industries">
      {PROFESSION_STORIES.map((story) => {
        const isActive = activeId === story.id
        return (
          <article
            key={story.id}
            role="listitem"
            onMouseEnter={() => setActiveId(story.id)}
            onClick={() => setActiveId(story.id)}
            className={`mkt-expand-card flex flex-col justify-between p-4 sm:p-5 ${
              isActive ? 'is-active' : ''
            }`.trim()}
          >
            <img
              src={story.image}
              alt={story.imageAlt}
              loading="eager"
              decoding="async"
              className={`mkt-photo-img ${story.focalClass}`}
            />
            <div className="mkt-photo-scrim" aria-hidden="true" />

            {/* Top frosted sector pill */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <span
                className={`mkt-photo-pill ${isActive ? 'mkt-photo-pill-accent' : ''}`.trim()}
              >
                {story.eyebrow}
              </span>
              {isActive ? (
                <span className="mkt-photo-pill hidden md:inline-flex">
                  17 Starter Tables
                </span>
              ) : null}
            </div>

            {/* Bottom content overlay */}
            <div className="relative z-10 space-y-2.5 text-white">
              <h3 className="text-base sm:text-lg font-semibold tracking-tight leading-snug text-white">
                {story.title}
              </h3>

              <div className="mkt-expand-extra space-y-3">
                <p className="text-xs text-slate-200/95 leading-relaxed max-w-md">
                  {story.summary}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {story.tables.map((tbl) => (
                    <span key={tbl} className="mkt-photo-pill">
                      {tbl}
                    </span>
                  ))}
                </div>

                {onSelectPack ? (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="primary"
                      onClick={(event) => {
                        event.stopPropagation()
                        onSelectPack(story.packKey)
                      }}
                      className="px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                    >
                      <span>
                        {isAuthenticated
                          ? `Inspect ${story.eyebrow} pack`
                          : `Start with ${story.eyebrow}`}
                      </span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}
