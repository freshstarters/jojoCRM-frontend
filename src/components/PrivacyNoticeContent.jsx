import { Card } from './Card.jsx'

export function PrivacyNoticeContent({ notice, compact = false }) {
  if (!notice) return null

  const hosting = notice.hosting || {}
  const roles = notice.roles || {}
  const dpc = notice.dpc_registration || {}
  const providers = Array.isArray(notice.providers) ? notice.providers : []
  const rights = notice.tenant_rights || {}

  return (
    <div className={compact ? 'space-y-4 text-xs' : 'space-y-5 text-xs'}>
      {/* Hosting Locations */}
      <Card variant="subtle" className="p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-main">Hosting Locations</h3>
          <span className="badge badge-info">Notice v{notice.version || '2026-01'}</span>
        </div>
        <p className="text-sub leading-relaxed">{hosting.summary}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-lg border crm-border p-3 space-y-0.5">
            <span className="text-[11px] uppercase tracking-wider text-sub block">
              Application Database
            </span>
            <span className="font-semibold text-main block">
              {hosting.database_location || 'Not configured'}
            </span>
          </div>
          <div className="rounded-lg border crm-border p-3 space-y-0.5">
            <span className="text-[11px] uppercase tracking-wider text-sub block">
              File Storage (Cloudflare R2)
            </span>
            <span className="font-semibold text-main block">
              {hosting.file_storage_location || 'Not configured'}
            </span>
          </div>
        </div>
      </Card>

      {/* Data Controller & Processor Roles */}
      <Card variant="subtle" className="p-4 space-y-2.5">
        <h3 className="text-sm font-semibold text-main">
          Data Controller &amp; Processing Terms
        </h3>
        <p className="text-sub leading-relaxed">{roles.summary}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-lg border crm-border p-3 space-y-0.5">
            <span className="text-[11px] uppercase tracking-wider text-sub block">
              Data Controller (CRM Records)
            </span>
            <span className="font-semibold text-main block">
              {roles.controller || 'Tenant (Workspace organization)'}
            </span>
          </div>
          <div className="rounded-lg border crm-border p-3 space-y-0.5">
            <span className="text-[11px] uppercase tracking-wider text-sub block">
              Data Processor (CRM Records)
            </span>
            <span className="font-semibold text-main block">
              {roles.processor || 'jojoCRM'}
            </span>
          </div>
        </div>
      </Card>

      {/* Sub-processors & Active Providers */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-main">
            Service Providers &amp; Sub-processors
          </h3>
          <span className="badge badge-neutral num-tabular">
            {providers.length} listed
          </span>
        </div>
        <div className="crm-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b crm-border text-[11px] uppercase tracking-wider text-sub">
                  <th className="py-2.5 px-3.5 font-medium">Category</th>
                  <th className="py-2.5 px-3.5 font-medium">Provider</th>
                  <th className="py-2.5 px-3.5 font-medium">Purpose</th>
                  <th className="py-2.5 px-3.5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y crm-border">
                {providers.map((provider) => (
                  <tr key={provider.key || provider.category}>
                    <td className="py-2.5 px-3.5 font-medium text-main whitespace-nowrap">
                      {provider.category}
                    </td>
                    <td className="py-2.5 px-3.5 text-body whitespace-nowrap">
                      {provider.name}
                    </td>
                    <td className="py-2.5 px-3.5 text-sub leading-relaxed">
                      {provider.purpose}
                    </td>
                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                      <span
                        className={`badge ${
                          provider.enabled ? 'badge-success' : 'badge-neutral'
                        }`}
                      >
                        {provider.enabled ? 'Active' : 'Not configured'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Ghana Data Protection Act, 2012 (Act 843) */}
      <Card variant="subtle" className="p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-main">
            {dpc.act || 'Data Protection Act, 2012 (Act 843)'}
          </h3>
          <span
            className={`badge ${dpc.registered ? 'badge-success' : 'badge-info'}`}
          >
            {dpc.registered ? 'DPC Registered' : 'Act 843'}
          </span>
        </div>
        <p className="text-sub leading-relaxed">{dpc.status_text}</p>
        {dpc.registration_number ? (
          <div className="text-main font-medium num-tabular">
            Registration reference: {dpc.registration_number}
          </div>
        ) : null}
      </Card>

      {/* Tenant Export & Deletion Rights */}
      {!compact && (rights.export || rights.delete) ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rights.export ? (
            <Card variant="subtle" className="p-4 space-y-1.5">
              <h3 className="text-sm font-semibold text-main">Workspace Export</h3>
              <p className="text-sub leading-relaxed">{rights.export}</p>
            </Card>
          ) : null}
          {rights.delete ? (
            <Card variant="subtle" className="p-4 space-y-1.5">
              <h3 className="text-sm font-semibold text-main">Workspace Deletion</h3>
              <p className="text-sub leading-relaxed">{rights.delete}</p>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
