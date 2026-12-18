
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { getUserFacingErrorMessage, readApiError, type PagedResult } from '../shared/goodsReceiptsApi'
import '../products/ProductsPage.css'
import '../products/ProductCreateForm.css'

type Category = {
  id: number
  code: string
  name: string
  description: string | null
  isActive: boolean
}

type Props = {
  token: string
  canEditCategories: boolean
  onUnauthorized: () => void
}

const PAGE_SIZE = 8

// Pokazuję listę kategorii z wyszukiwaniem, filtrem statusu i stronicowaniem.
export default function ProductCategoriesPage({
  token,
  canEditCategories,
  onUnauthorized,
}: Props) {
  const location = useLocation()
  // Odbieram komunikat przekazany przez nawigację, np. po zapisaniu kategorii.
  const routeNotice = (
    location.state as { notice?: string } | null
  )?.notice

  const [data, setData] = useState<PagedResult<Category> | null>(null)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [reload, setReload] = useState(0)

  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  // Pilnuję, żeby naraz szła tylko jedna zmiana statusu.
  const mutationInProgress = useRef(false)

  function refresh() {
    setReload(value => value + 1)
  }

  // Pobieram stronę kategorii przy zmianie frazy, statusu, strony lub odświeżeniu.
  useEffect(() => {
    const controller = new AbortController()

    async function loadCategories() {
      setLoading(true)
      setListError(null)

      const params = new URLSearchParams({
        Page: String(page),
        PageSize: String(PAGE_SIZE),
        SortBy: 'name',
      })

      if (search) params.set('Search', search)

      if (status !== 'all') {
        params.set('IsActive', String(status === 'active'))
      }

      try {
        const response = await fetch(
          `/api/product-categories?${params}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        )

        if (controller.signal.aborted) return

        if (response.status === 401) {
          onUnauthorized()
          return
        }

        if (!response.ok) {
          throw new Error(
            await readApiError(response, 'Błąd pobierania kategorii'),
          )
        }

        const result = await response.json() as PagedResult<Category>

        if (controller.signal.aborted) return

        const lastPage = Math.max(
          1,
          Math.ceil(result.totalCount / PAGE_SIZE),
        )

        // Jeśli bieżąca strona przestała istnieć, przechodzę na ostatnią dostępną.
        if (page > lastPage) {
          setPage(lastPage)
          return
        }

        setData(result)
      } catch (err) {
        if (controller.signal.aborted) return

        setListError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać kategorii.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadCategories()
    return () => controller.abort()
  }, [token, page, search, status, reload, onUnauthorized])

  // Zapisuję wpisaną frazę jako aktywny filtr i wracam na pierwszą stronę.
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setStatus('all')
    setPage(1)
  }

  // Przełączam status kategorii; o potwierdzenie pytam tylko przy dezaktywacji.
  async function toggleActive(category: Category) {
    if (!canEditCategories || mutationInProgress.current) return

    if (
      category.isActive &&
      !window.confirm(
        `Dezaktywować kategorię ${category.code} — ${category.name}?`,
      )
    ) {
      return
    }

    mutationInProgress.current = true
    setBusyId(category.id)
    setActionError(null)
    setSuccess(null)

    try {
      let response: Response

      if (category.isActive) {
        response = await fetch(
          `/api/product-categories/${category.id}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          },
        )
      } else {
        // API nie ma osobnej aktywacji, więc pobieram kategorię i wysyłam ją z isActive.
        const detailResponse = await fetch(
          `/api/product-categories/${category.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        )

        if (detailResponse.status === 401) {
          onUnauthorized()
          return
        }

        if (!detailResponse.ok) {
          throw new Error(
            await readApiError(
              detailResponse,
              'Nie udało się pobrać kategorii',
            ),
          )
        }

        const current = await detailResponse.json() as Category

        response = await fetch(
          `/api/product-categories/${category.id}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              code: current.code,
              name: current.name,
              description: current.description,
              isActive: true,
            }),
          },
        )
      }

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        throw new Error(
          await readApiError(
            response,
            'Nie udało się zmienić statusu kategorii',
          ),
        )
      }

      setSuccess(
        `Kategoria ${category.code} została ${
          category.isActive ? 'dezaktywowana' : 'aktywowana'
        }.`,
      )
    } catch (err) {
      setActionError(
        err instanceof TypeError
          ? 'Utracono połączenie. Sprawdź status kategorii przed ponowieniem operacji.'
          : getUserFacingErrorMessage(err, 'Nie udało się zmienić statusu kategorii.'),
      )
    } finally {
      // Zawsze odświeżam listę, bo przy błędzie stan na serwerze mógł się zmienić.
      mutationInProgress.current = false
      setBusyId(null)
      refresh()
    }
  }

  const totalCount = data?.totalCount ?? 0
  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  )

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Kategorie produktów</h2>
        </div>

        <div className="panel-heading-actions">
          {canEditCategories && (
            <Link className="button-primary" to="/categories/new">
              + Dodaj kategorię
            </Link>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={refresh}
          >
            Odśwież
          </button>
        </div>
      </div>

      {(success || routeNotice) && (
        <div className="product-success" role="status">
          {success || routeNotice}
        </div>
      )}

      {actionError && (
        <div className="error-message" role="alert">
          {actionError}
        </div>
      )}

      {listError && (
        <div className="error-message" role="alert">
          {listError}
        </div>
      )}

      <form className="product-filters" onSubmit={handleSearch}>
        <div className="filter-search">
          <label htmlFor="category-search">Szukaj kategorii</label>
          <input
            id="category-search"
            value={searchInput}
            maxLength={100}
            placeholder="Kod lub nazwa"
            onChange={event => setSearchInput(event.target.value)}
          />
        </div>

        <div className="filter-status">
          <label htmlFor="category-status">Status</label>
          <select
            id="category-status"
            value={status}
            onChange={event => {
              setStatus(event.target.value)
              setPage(1)
            }}
          >
            <option value="all">Wszystkie</option>
            <option value="active">Aktywne</option>
            <option value="inactive">Nieaktywne</option>
          </select>
        </div>

        <button type="submit" className="button-primary">
          Szukaj
        </button>

        <button
          type="button"
          className="button-secondary"
          onClick={clearFilters}
        >
          Wyczyść
        </button>
      </form>

      <div className="results-info" aria-live="polite">
        {loading
          ? 'Pobieranie kategorii...'
          : listError
            ? 'Błąd pobierania listy.'
            : `Znaleziono: ${totalCount}`}
      </div>

      {!loading && !listError && data?.items.length === 0 && (
        <div className="empty-state">
          <strong>Brak kategorii</strong>
          <p>Nie znaleziono kategorii dla wybranych filtrów.</p>
        </div>
      )}

      {!loading && !listError && data && data.items.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Nazwa</th>
                <th>Opis</th>
                <th>Status</th>
                <th>Akcje</th>
              </tr>
            </thead>

            <tbody>
              {data.items.map(category => (
                <tr key={category.id}>
                  <td><strong>{category.code}</strong></td>
                  <td>{category.name}</td>
                  <td>{category.description || '—'}</td>
                  <td>
                    <span
                      className={`status-pill ${
                        category.isActive ? 'active' : 'inactive'
                      }`}
                    >
                      {category.isActive ? 'Aktywna' : 'Nieaktywna'}
                    </span>
                  </td>
                  <td>
                    <div className="product-row-actions">
                      <Link
                        className="button-secondary product-small-button"
                        to={`/categories/${category.id}`}
                      >
                        Szczegóły
                      </Link>

                      {canEditCategories && (
                        <>
                          <Link
                            className="button-secondary product-small-button"
                            to={`/categories/${category.id}/edit`}
                          >
                            Edytuj
                          </Link>

                          <button
                            type="button"
                            className={
                              category.isActive
                                ? 'product-danger-button'
                                : 'product-activate-button'
                            }
                            disabled={busyId !== null || loading}
                            onClick={() => void toggleActive(category)}
                          >
                            {busyId === category.id
                              ? 'Zapisywanie...'
                              : category.isActive
                                ? 'Dezaktywuj'
                                : 'Aktywuj'}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !listError && totalCount > 0 && (
        <div className="pagination">
          <span>Strona {page} z {totalPages}</span>

          <div className="pagination-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={page <= 1 || loading || busyId !== null}
              onClick={() => setPage(current => Math.max(1, current - 1))}
            >
              Poprzednia
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={
                page >= totalPages || loading || busyId !== null
              }
              onClick={() =>
                setPage(current => Math.min(totalPages, current + 1))}
            >
              Następna
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
