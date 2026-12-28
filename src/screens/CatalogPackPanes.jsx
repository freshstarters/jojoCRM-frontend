import { CatalogPackPane } from '../components/crm/CatalogPackPane.jsx'

export function SuppliersPane(props) {
  return <CatalogPackPane {...props} objectKey="supplier" />
}

export function PurchasesPane(props) {
  return <CatalogPackPane {...props} objectKey="purchase" />
}

export function ShipmentsPane(props) {
  return <CatalogPackPane {...props} objectKey="shipment" />
}

export function ProgramsPane(props) {
  return <CatalogPackPane {...props} objectKey="program" />
}

export function EnrollmentsPane(props) {
  return <CatalogPackPane {...props} objectKey="enrollment" />
}

export function MembershipsPane(props) {
  return <CatalogPackPane {...props} objectKey="membership" />
}

export function BookingsPane(props) {
  return <CatalogPackPane {...props} objectKey="booking" />
}
