export function OrderedRecordSections({ sections = [], renderField }) {
  if (!Array.isArray(sections) || sections.length === 0) return null

  return (
    <div className="space-y-4">
      {sections.map((section) => {
        const renderedFields = (section.fields || [])
          .map((f) => {
            const node = renderField?.(f.key, f)
            if (!node) return null
            return (
              <div key={f.key} data-record-field-key={f.key}>
                {node}
              </div>
            )
          })
          .filter(Boolean)

        if (renderedFields.length === 0) return null

        return (
          <div
            key={section.id}
            data-record-section-id={section.id}
            className="space-y-2.5 pt-2 border-t crm-border first:border-t-0 first:pt-0"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-sub">
              {section.title}
            </div>
            <div className="space-y-3">{renderedFields}</div>
          </div>
        )
      })}
    </div>
  )
}
