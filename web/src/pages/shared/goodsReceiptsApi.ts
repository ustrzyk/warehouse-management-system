// Odpowiadam kształtem stronicowanej odpowiedzi z API.
export type PagedResult<T> = {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

export type Warehouse = {
  id: number
  code: string
  name: string
  isActive: boolean
}

export type Product = {
  id: number
  code: string
  name: string
  isActive: boolean
  unitOfMeasureSymbol: string
}

export type ProductBatch = {
  id: number
  productId: number
  batchNumber: string
  isActive: boolean
}

export type GoodsReceipt = {
  id: number
  number: string
  warehouseId: number
  warehouseCode: string
  supplierName: string | null
  status: string
  createdAtUtc: string
  receivedAtUtc: string | null
  logisticUnitId: number | null
}

export type GoodsReceiptItem = {
  id: number
  goodsReceiptId: number
  productId: number
  productCode: string
  productName: string
  productBatchId: number | null
  batchNumber: string | null
  quantity: number
}

// Opisuję format ProblemDetails zwracany przez backend przy błędach.
type ApiProblem = {
  detail?: string
  title?: string
  errors?: Record<string, string[]>
}

// Rzucam ten błąd po 401, żeby ekran mógł wylogować użytkownika.
export class SessionExpiredError extends Error {
  constructor() {
    super('Sesja wygasła.')
  }
}

// Zamieniam wyjątek na komunikat dla użytkownika, a błąd sieci na czytelny tekst.
export function getUserFacingErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!(error instanceof Error)) return fallback

  // Rozpoznaję błędy fetch z różnych przeglądarek, gdy serwer jest nieosiągalny.
  if (
    error instanceof TypeError &&
    /^(failed to fetch|load failed|networkerror when attempting to fetch resource\.)$/i
      .test(error.message.trim())
  ) {
    return 'Nie udało się połączyć z serwerem. ' +
      'Sprawdź połączenie i spróbuj ponownie.'
  }

  return error.message || fallback
}

// Wyciągam z odpowiedzi API najlepszy możliwy komunikat błędu dla użytkownika.
export async function readApiError(
  response: Response,
  fallback: string,
): Promise<string> {
  if (response.status === 401) {
    return 'Sesja wygasła. Zaloguj się ponownie.'
  }

  if (response.status === 403) {
    return 'Brak uprawnień do wykonania tej operacji.'
  }

  // Ciało odpowiedzi może nie być JSON-em, wtedy po prostu dostaję null.
  const problem = await response.json().catch(() => null) as
    ApiProblem | null

  if (
    typeof problem?.detail === 'string' &&
    problem.detail.trim()
  ) {
    return problem.detail
  }

  // Zbieram błędy walidacji ze wszystkich pól i pokazuję najwyżej trzy.
  const validationMessages = Object.values(
    problem?.errors ?? {},
  )
    .flat()
    .filter(message =>
      typeof message === 'string' && message.trim(),
    )

  if (validationMessages.length > 0) {
    return validationMessages.slice(0, 3).join(' ')
  }

  if (response.status === 404) {
    return 'Nie znaleziono wskazanego elementu.'
  }

  return `${fallback} (HTTP ${response.status}).`
}

// Pobieram wszystkie strony listy po 100 rekordów, aż zbiorę całość.
export async function fetchAllPages<T>(
  url: string,
  token: string,
  signal: AbortSignal,
): Promise<T[]> {
  const items: T[] = []
  let page = 1
  let totalCount: number
  do {
    const params = new URLSearchParams({ Page: String(page), PageSize: '100' })
    const separator = url.includes('?') ? '&' : '?'
    const response = await fetch(`${url}${separator}${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    })
    if (response.status === 401) throw new SessionExpiredError()
    if (!response.ok) {
      throw new Error(await readApiError(response, 'Nie udało się pobrać danych'))
    }
    const result = (await response.json()) as PagedResult<T>
    items.push(...result.items)
    totalCount = result.totalCount
    // Przerywam przy pustej stronie, żeby nie zapętlić się, gdy dane się zmienią.
    if (result.items.length === 0) break
    page += 1
  } while (items.length < totalCount)
  return items
}

export { formatDate } from './utcDate'

// Tłumaczę status przyjęcia z API na polską etykietę.
export function receiptStatus(status: string) {
  return status === 'Draft' ? 'Szkic' : status === 'Received' ? 'Przyjęte' : status
}
