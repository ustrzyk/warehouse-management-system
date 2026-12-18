// Trzymam tu ścieżki SVG ikon menu, każda w siatce 24x24.
const paths = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  product: 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
  folder: 'M3 6V4h7l2 3h9v13H3z M3 10h18',
  measure: 'M3 7h18v10H3z M7 7v5 M12 7v3 M17 7v5',
  batch: 'M3 5v14 M7 5v10 M10 5v14 M14 5v10 M17 5v14 M21 5v14',
  warehouse: 'M2 21V8l10-5 10 5v13H2z M7 21V11h10v10 M7 16h10',
  stock: 'M3 4h18v16H3z M3 10h18 M3 15h18 M9 4v16',
  pallet: 'M4 14V6h16v8H4z M12 6v8 M2 18h20 M5 18v2 M19 18v2',
  receipt: 'M12 3v12 M7 10l5 5 5-5 M3 15v6h18v-6',
  order: 'M9 5H5v16h14V5h-4 M9 3h6v4H9z M9 12h6 M9 16h4',
  shipment: 'M3 17V5h11v12H8 M14 9h4l4 5v3h-2 M14 17h2 M8 18a2 2 0 1 0-4 0 2 2 0 1 0 4 0 M20 18a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  reports: 'M3 3v18h18 M8 16v-4 M13 16V5 M18 16V9',
  users: 'M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M3 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  move: 'M3 7h17l-4-4 M21 17H4l4 4',
  history: 'M3 10a9 9 0 1 1 2 8 M3 4v6h6 M12 7v5l4 2',
  check: 'M4 12l5 5 11-11',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  logout: 'M10 3H4v18h6 M9 12h12 M16 7l5 5-5 5',
}

export type IconName = keyof typeof paths

// Rysuję ikonę obrysem w kolorze tekstu, więc dopasowuje się do stanu linku.
export default function NavigationIcon({ name }: { name: IconName }) {
  return (
    <svg className="nav-icon" aria-hidden="true" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}
