import { useState } from 'react'

// Stronicuję listę po stronie klienta i nie wychodzę poza ostatnią stronę.
export function usePagination<T>(items: readonly T[], pageSize = 5) {
  const [requestedPage, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(items.length / pageSize))
  const page = Math.min(requestedPage, pages)
  return {
    page,
    pages,
    setPage,
    rows: items.slice((page - 1) * pageSize, page * pageSize),
  }
}
