// Opisuję dane i operacje dotyczące systemu magazynowego.
export type PagedResult<T> = {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

// Opisuję dane i operacje dotyczące systemu magazynowego.
export type PaginationQuery = {
  page?: number
  pageSize?: number
}
