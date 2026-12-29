import { formatDateTime, formatGhs } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'

export function RecordLinksSection({
  linkedRecords,
  contactLabel = 'Contact',
  contactPluralLabel = '',
  userTimezone = 'Africa/Accra',
  onOpenRecord,
}) {
  if (!linkedRecords) return null

  const resolvedContactPlural = contactPluralLabel || `${contactLabel}s`
  const groups = []

  if (linkedRecords.account) {
    groups.push({
      title: 'Account',
      items: [
        {
          paneId: 'accounts',
          recordId: linkedRecords.account.id,
          label: linkedRecords.account.name,
          meta: linkedRecords.account.city || 'Company',
        },
      ],
    })
  }

  if (linkedRecords.contact) {
    groups.push({
      title: contactLabel,
      items: [
        {
          paneId: 'contacts',
          recordId: linkedRecords.contact.id,
          label: linkedRecords.contact.name,
          meta:
            linkedRecords.contact.email ||
            linkedRecords.contact.phone ||
            contactLabel,
        },
      ],
    })
  }

  if (Array.isArray(linkedRecords.contacts) && linkedRecords.contacts.length > 0) {
    groups.push({
      title: `Linked ${resolvedContactPlural}`,
      items: linkedRecords.contacts.map((c) => ({
        paneId: 'contacts',
        recordId: c.id,
        label: c.name,
        meta: c.title || c.email || contactLabel,
      })),
    })
  }

  if (Array.isArray(linkedRecords.deals) && linkedRecords.deals.length > 0) {
    groups.push({
      title: 'Deals',
      items: linkedRecords.deals.map((d) => ({
        paneId: 'deals',
        recordId: d.id,
        label: d.title,
        meta: [
          d.stage,
          d.amount !== undefined && d.amount !== null ? formatGhs(d.amount) : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.invoices) && linkedRecords.invoices.length > 0) {
    groups.push({
      title: 'Invoices',
      items: linkedRecords.invoices.map((inv) => ({
        paneId: 'invoicing',
        recordId: inv.id,
        label: inv.invoice_number,
        meta: [
          inv.status,
          inv.total_amount !== undefined && inv.total_amount !== null
            ? formatGhs(inv.total_amount)
            : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.contracts) && linkedRecords.contracts.length > 0) {
    groups.push({
      title: 'Contracts',
      items: linkedRecords.contracts.map((ctr) => ({
        paneId: 'contracts',
        recordId: ctr.id,
        label: ctr.title,
        meta: [
          ctr.status,
          ctr.value !== undefined && ctr.value !== null ? formatGhs(ctr.value) : '',
          ctr.renewal_date ? `Renews ${ctr.renewal_date}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.policies) && linkedRecords.policies.length > 0) {
    groups.push({
      title: 'Policies',
      items: linkedRecords.policies.map((pol) => ({
        paneId: 'policies',
        recordId: pol.id,
        label: pol.product_name || pol.code,
        meta: [
          pol.status,
          pol.premium !== undefined && pol.premium !== null ? formatGhs(pol.premium) : '',
          pol.renewal_date ? `Renews ${pol.renewal_date}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (linkedRecords.customer_subscription) {
    const sub = linkedRecords.customer_subscription
    groups.push({
      title: 'Customer Subscription',
      items: [
        {
          paneId: 'invoicing',
          subtabId: 'subscriptions',
          recordId: sub.id,
          label: `${sub.code} · ${sub.label}`,
          meta: [
            sub.status,
            sub.amount !== undefined && sub.amount !== null ? formatGhs(sub.amount) : '',
            sub.interval ? `${sub.interval}ly` : '',
          ]
            .filter(Boolean)
            .join(' · '),
        },
      ],
    })
  }

  if (
    Array.isArray(linkedRecords.customer_subscriptions) &&
    linkedRecords.customer_subscriptions.length > 0
  ) {
    groups.push({
      title: 'Customer Subscriptions',
      items: linkedRecords.customer_subscriptions.map((sub) => ({
        paneId: 'invoicing',
        subtabId: 'subscriptions',
        recordId: sub.id,
        label: `${sub.code} · ${sub.label}`,
        meta: [
          sub.status,
          sub.amount !== undefined && sub.amount !== null ? formatGhs(sub.amount) : '',
          sub.interval ? `${sub.interval}ly` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.jobs) && linkedRecords.jobs.length > 0) {
    groups.push({
      title: 'Jobs',
      items: linkedRecords.jobs.map((j) => ({
        paneId: 'jobs',
        recordId: j.id,
        label: j.title,
        meta: [j.status, j.due_date ? `Due ${j.due_date}` : '']
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (
    Array.isArray(linkedRecords.appointments) &&
    linkedRecords.appointments.length > 0
  ) {
    groups.push({
      title: 'Appointments',
      items: linkedRecords.appointments.map((a) => ({
        paneId: 'appointments',
        recordId: a.id,
        label: a.title,
        meta: a.status || '',
      })),
    })
  }

  if (Array.isArray(linkedRecords.visits) && linkedRecords.visits.length > 0) {
    groups.push({
      title: 'Visits',
      items: linkedRecords.visits.map((v) => ({
        paneId: 'visits',
        recordId: v.id,
        label: v.reason,
        meta: [
          v.date ? formatDateTime(v.date, userTimezone) : '',
          v.follow_up ? 'Follow-up noted' : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.tickets) && linkedRecords.tickets.length > 0) {
    groups.push({
      title: 'Support Tickets',
      items: linkedRecords.tickets.map((t) => ({
        paneId: 'tickets',
        recordId: t.id,
        label: t.title,
        meta: [t.status, t.priority].filter(Boolean).join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.campaigns) && linkedRecords.campaigns.length > 0) {
    groups.push({
      title: 'Campaigns',
      items: linkedRecords.campaigns.map((cmp) => ({
        paneId: 'campaigns',
        recordId: cmp.id,
        label: cmp.name || cmp.code,
        meta: [cmp.channel_label || cmp.channel, cmp.status]
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.source_leads) && linkedRecords.source_leads.length > 0) {
    groups.push({
      title:
        linkedRecords.source_leads.length === 1
          ? 'Converted from Lead'
          : 'Converted from Leads',
      items: linkedRecords.source_leads.map((lead) => ({
        paneId: 'leads',
        recordId: lead.id,
        label: lead.name,
        meta: [lead.record_code, lead.company, lead.status === 'converted' ? 'Converted' : 'Open']
          .filter(Boolean)
          .join(' · '),
      })),
    })
  } else if (linkedRecords.lead) {
    groups.push({
      title: 'Converted from Lead',
      items: [
        {
          paneId: 'leads',
          recordId: linkedRecords.lead.id,
          label: linkedRecords.lead.name,
          meta: [
            linkedRecords.lead.record_code,
            linkedRecords.lead.company,
            linkedRecords.lead.status === 'converted' ? 'Converted' : 'Open',
          ]
            .filter(Boolean)
            .join(' · '),
        },
      ],
    })
  }

  if (Array.isArray(linkedRecords.custom_records) && linkedRecords.custom_records.length > 0) {
    const byTable = new Map()
    for (const item of linkedRecords.custom_records) {
      const groupTitle = item.table_plural_name || item.table_name || 'Custom Records'
      if (!byTable.has(groupTitle)) {
        byTable.set(groupTitle, [])
      }
      byTable.get(groupTitle).push({
        paneId: 'custom-tables',
        subtabId: item.object_key,
        recordId: item.id,
        label: item.label || item.code,
        meta: [item.code, item.field_label].filter(Boolean).join(' · '),
      })
    }
    for (const [title, items] of byTable.entries()) {
      groups.push({ title, items })
    }
  }

  if (linkedRecords.supplier) {
    groups.push({
      title: 'Supplier',
      items: [
        {
          paneId: 'suppliers',
          recordId: linkedRecords.supplier.id,
          label: linkedRecords.supplier.name,
          meta: linkedRecords.supplier.city || linkedRecords.supplier.supplies || 'Supplier',
        },
      ],
    })
  }

  if (linkedRecords.purchase) {
    groups.push({
      title: 'Purchase',
      items: [
        {
          paneId: 'purchases',
          recordId: linkedRecords.purchase.id,
          label: linkedRecords.purchase.title,
          meta: linkedRecords.purchase.status || 'Purchase',
        },
      ],
    })
  }

  if (linkedRecords.invoice) {
    groups.push({
      title: 'Invoice',
      items: [
        {
          paneId: 'invoicing',
          recordId: linkedRecords.invoice.id,
          label: linkedRecords.invoice.invoice_number,
          meta: linkedRecords.invoice.status || 'Invoice',
          subtabId: 'invoices',
        },
      ],
    })
  }

  if (Array.isArray(linkedRecords.purchases) && linkedRecords.purchases.length > 0) {
    groups.push({
      title: 'Purchases',
      items: linkedRecords.purchases.map((p) => ({
        paneId: 'purchases',
        recordId: p.id,
        label: p.title,
        meta: [
          p.status,
          p.total_amount !== undefined && p.total_amount !== null
            ? formatGhs(p.total_amount)
            : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.shipments) && linkedRecords.shipments.length > 0) {
    groups.push({
      title: 'Shipments',
      items: linkedRecords.shipments.map((s) => ({
        paneId: 'shipments',
        recordId: s.id,
        label: s.reference,
        meta: [s.status, s.destination].filter(Boolean).join(' · '),
      })),
    })
  }

  if (linkedRecords.program) {
    groups.push({
      title: 'Program',
      items: [
        {
          paneId: 'programs',
          recordId: linkedRecords.program.id,
          label: linkedRecords.program.name,
          meta: [linkedRecords.program.code, linkedRecords.program.status].filter(Boolean).join(' · '),
        },
      ],
    })
  }

  if (Array.isArray(linkedRecords.enrollments) && linkedRecords.enrollments.length > 0) {
    groups.push({
      title: 'Enrollments',
      items: linkedRecords.enrollments.map((e) => ({
        paneId: 'enrollments',
        recordId: e.id,
        label: e.label || `ENR-${e.id}`,
        meta: [e.status, e.start_date].filter(Boolean).join(' · '),
      })),
    })
  }

  if (linkedRecords.renewed_from) {
    groups.push({
      title: 'Renewed from',
      items: [
        {
          paneId: 'memberships',
          recordId: linkedRecords.renewed_from.id,
          label: linkedRecords.renewed_from.plan_name,
          meta: linkedRecords.renewed_from.status || 'Membership',
        },
      ],
    })
  }

  if (Array.isArray(linkedRecords.renewals) && linkedRecords.renewals.length > 0) {
    groups.push({
      title: 'Renewals',
      items: linkedRecords.renewals.map((r) => ({
        paneId: 'memberships',
        recordId: r.id,
        label: r.plan_name,
        meta: [r.status, r.start_date].filter(Boolean).join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.memberships) && linkedRecords.memberships.length > 0) {
    groups.push({
      title: 'Memberships',
      items: linkedRecords.memberships.map((m) => ({
        paneId: 'memberships',
        recordId: m.id,
        label: m.plan_name,
        meta: [m.status, m.end_date].filter(Boolean).join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.bookings) && linkedRecords.bookings.length > 0) {
    groups.push({
      title: 'Bookings',
      items: linkedRecords.bookings.map((b) => ({
        paneId: 'bookings',
        recordId: b.id,
        label: b.title,
        meta: [b.status, b.start_date].filter(Boolean).join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.vehicles) && linkedRecords.vehicles.length > 0) {
    groups.push({
      title: 'Vehicles',
      items: linkedRecords.vehicles.map((v) => ({
        paneId: 'vehicles',
        recordId: v.id,
        label: v.name,
        meta: [v.registration_number, v.status].filter(Boolean).join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.properties) && linkedRecords.properties.length > 0) {
    groups.push({
      title: 'Properties',
      items: linkedRecords.properties.map((p) => ({
        paneId: 'properties',
        recordId: p.id,
        label: p.name,
        meta: [p.city, p.status].filter(Boolean).join(' · '),
      })),
    })
  }

  if (Array.isArray(linkedRecords.assets) && linkedRecords.assets.length > 0) {
    groups.push({
      title: 'Assets',
      items: linkedRecords.assets.map((a) => ({
        paneId: 'assets',
        recordId: a.id,
        label: a.name,
        meta: [a.serial_number, a.status].filter(Boolean).join(' · '),
      })),
    })
  }

  if (groups.length === 0) {
    return null
  }

  return (
    <div className="space-y-3 pt-2 border-t crm-border">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-sub">
        Linked records
      </h4>
      <div className="space-y-2.5">
        {groups.map((group) => (
          <div key={group.title} className="space-y-1.5">
            <div className="text-[11px] font-medium text-sub">{group.title}</div>
            <div className="space-y-1.5">
              {group.items.map((item) => (
                <div
                  key={`${item.paneId}-${item.recordId}`}
                  className="crm-subtle px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-main truncate">{item.label}</div>
                    {item.meta ? (
                      <div className="text-[11px] text-sub truncate">{item.meta}</div>
                    ) : null}
                  </div>
                  {onOpenRecord ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        onOpenRecord(item.paneId, item.recordId, item.subtabId || '')
                      }
                      className="px-2.5 py-1 text-[11px] shrink-0"
                    >
                      Open
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
