
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { readApiError, type PagedResult } from './goodsReceiptsApi'
import './ProductsPage.css'
import './ProductCreateForm.css'

type ProductCategory = {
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

const PAGE_SIZE = 10

export default function ProductCategoriesPage({
  token,
  canEditCategories,
  onUnauthorized,
}: Props) {
  const [data, setData] = useState<PagedResult<ProductCategory> | null>(null)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProductCategory | null>(null)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const mutationInProgress = useRef(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadCategories() {
      setLoading(true)
      setListError(null)
      setData(null)

      const params = new URLSearchParams({
        Page: String(page),
        PageSize: String(PAGE_SIZE),
        SortBy: 'name',
      })

      if (search) {
        params.set('Search', search)
      }

      if (status !== 'all') {
        params.set('IsActive', String(status === 'active'))
      }

      try {
        const response = await fetch(
          `/api/product-categories?${params}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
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
            await readApiError(
              response,
              'Błąd pobierania kategorii',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<ProductCategory>

        if (controller.signal.aborted) return

        const lastPage = Math.max(
          1,
          Math.ceil(result.totalCount / PAGE_SIZE),
        )

        if (page > lastPage) {
          setPage(lastPage)
          return
        }

        setData(result)
      } catch (err) {
        if (controller.signal.aborted) return

        setListError(
          err instanceof Error
            ? err.message
            : 'Błąd pobierania kategorii.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadCategories()
    return () => controller.abort()
  }, [token, page, search, status, reload, onUnauthorized])

  function refresh() {
    setReload(value => value + 1)
  }

  function startCreate() {
    if (!canEditCategories || mutationInProgress.current) return

    setEditing(null)
    setCode('')
    setName('')
    setDescription('')
    setFormOpen(true)
    setActionError(null)
    setSuccess(null)
  }

  function startEdit(category: ProductCategory) {
    if (!canEditCategories || mutationInProgress.current) return

    setEditing(category)
    setCode(category.code)
    setName(category.name)
    setDescription(category.description ?? '')
    setFormOpen(true)
    setActionError(null)
    setSuccess(null)
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!canEditCategories || mutationInProgress.current) return

    const normalizedCode = code.trim().toUpperCase()
    const normalizedName = name.trim()
    const normalizedDescription = description.trim() || null

    if (
      !normalizedCode ||
      normalizedCode.length > 30 ||
      !normalizedName ||
      normalizedName.length > 150 ||
      (normalizedDescription?.length ?? 0) > 250
    ) {
      setActionError(
        'Kod: 1–30 znaków, nazwa: 1–150, opis: maksymalnie 250.',
      )
      return
    }

    mutationInProgress.current = true
    setSaving(true)
    setActionError(null)
    setSuccess(null)

    try {
      const response = await fetch(
        editing
          ? `/api/product-categories/${editing.id}`
          : '/api/product-categories',
        {
          method: editing ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            code: normalizedCode,
            name: normalizedName,
            description: normalizedDescription,
            ...(editing ? { isActive: editing.isActive } : {}),
          }),
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        throw new Error(
          await readApiError(
            response,
            'Nie udało się zapisać kategorii',
          ),
        )
      }

      setSuccess(
        editing
          ? `Zapisano zmiany kategorii ${normalizedCode}.`
          : `Dodano kategorię ${normalizedCode}.`,
      )

      setEditing(null)
      setFormOpen(false)

      if (!editing) {
        setPage(1)
      }

      refresh()
    } catch (err) {
      if (err instanceof TypeError) {
        setFormOpen(false)
        setEditing(null)
        setActionError(
          'Połączenie zostało przerwane. Nie wiadomo, czy zapis się powiódł. ' +
          'Sprawdź listę przed ponowieniem operacji.',
        )
        refresh()
      } else {
        setActionError(
          err instanceof Error
            ? err.message
            : 'Błąd zapisywania kategorii.',
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  async function toggleActive(category: ProductCategory) {
    if (
      !canEditCategories ||
      mutationInProgress.current ||
      formOpen
    ) {
      return
    }

    if (
      category.isActive &&
      !window.confirm(
        `Dezaktywować kategorię ${category.code} — ${category.name}?\n\n` +
        'Kategoria pozostanie w bazie, ale nie będzie dostępna dla nowych produktów.',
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
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        )
      } else {
        // Pobranie aktualnych danych przed aktywacją.
        const detailResponse = await fetch(
          `/api/product-categories/${category.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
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
              'Błąd pobierania kategorii',
            ),
          )
        }

        const current =
          await detailResponse.json() as ProductCategory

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
            'Nie udało się zmienić statusu',
          ),
        )
      }

      setSuccess(
        `Kategoria ${category.code} została ${
          category.isActive ? 'dezaktywowana' : 'aktywowana'
        }.`,
      )

      refresh()
    } catch (err) {
      setActionError(
        err instanceof TypeError
          ? 'Utracono połączenie. Sprawdź aktualny status kategorii przed ponowieniem.'
          : err instanceof Error
            ? err.message
            : 'Błąd zmiany statusu kategorii.',
      )

      refresh()
    } finally {
      mutationInProgress.current = false
      setBusyId(null)
    }
  }

  const totalCount = data?.totalCount ?? 0
  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  )

  const actionsDisabled =
    saving || busyId !== null || formOpen || loading

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Kategorie produktów</h2>
          <p>
            Dodawanie, edycja i zarządzanie aktywnością kategorii.
          </p>
        </div>

        {canEditCategories && (
          <button
            type="button"
            className="button-primary"
            disabled={saving || busyId !== null || formOpen}
            onClick={startCreate}
          >
            + Dodaj kategorię
          </button>
        )}
      </div>

      {actionError && (
        <div className="error-message" role="alert">
          {actionError}
        </div>
      )}

      {success && (
        <div className="product-success" role="status">
          {success}
        </div>
      )}

      {formOpen && (
        <section className="product-editor">
          <h3>
            {editing
              ? `Edytuj kategorię ${editing.code}`
              : 'Nowa kategoria'}
          </h3>

          <p className="product-editor-description">
            Pola oznaczone gwiazdką są wymagane.
            Kod kategorii musi być unikalny.
          </p>

          <form onSubmit={event => void saveCategory(event)}>
            <div className="product-editor-grid">
              <div className="field">
                <label htmlFor="category-code">
                  Kod kategorii *
                </label>
                <input
                  id="category-code"
                  value={code}
                  required
                  maxLength={30}
                  disabled={saving}
                  onChange={event => setCode(event.target.value)}
                  placeholder="np. AGRO"
                />
              </div>

              <div className="field">
                <label htmlFor="category-name">
                  Nazwa kategorii *
                </label>
                <input
                  id="category-name"
                  value={name}
                  required
                  maxLength={150}
                  disabled={saving}
                  onChange={event => setName(event.target.value)}
                  placeholder="np. Artykuły rolnicze"
                />
              </div>

              <div className="field product-description-field">
                <label htmlFor="category-description">
                  Opis (opcjonalnie)
                </label>
                <textarea
                  id="category-description"
                  value={description}
                  maxLength={250}
                  rows={3}
                  disabled={saving}
                  onChange={event =>
                    setDescription(event.target.value)}
                />
              </div>
            </div>

            <div className="product-editor-actions">
              <button
                type="button"
                className="button-secondary"
                disabled={saving}
                onClick={() => {
                  setFormOpen(false)
                  setEditing(null)
                  setActionError(null)
                }}
              >
                Anuluj
              </button>

              <button
                type="submit"
                className="button-primary"
                disabled={saving}
              >
                {saving
                  ? 'Zapisywanie...'
                  : editing
                    ? 'Zapisz zmiany'
                    : 'Dodaj kategorię'}
              </button>
            </div>
          </form>
        </section>
      )}

      <form
        className="product-filters"
        onSubmit={event => {
          event.preventDefault()
          setSearch(searchInput.trim())
          setPage(1)
        }}
      >
        <div className="filter-search">
          <label htmlFor="category-search">
            Szukaj kategorii
          </label>
          <input
            id="category-search"
            value={searchInput}
            maxLength={100}
            placeholder="Kod lub nazwa"
            onChange={event =>
              setSearchInput(event.target.value)}
          />
        </div>

        <div className="filter-status">
          <label htmlFor="category-status">
            Status
          </label>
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
          onClick={() => {
            setSearchInput('')
            setSearch('')
            setStatus('all')
            setPage(1)
          }}
        >
          Wyczyść
        </button>
      </form>

      <div className="results-info" aria-live="polite">
        {loading
          ? 'Pobieranie kategorii...'
          : listError
            ? 'Nie udało się pobrać kategorii.'
            : `Liczba znalezionych kategorii: ${totalCount}`}
      </div>

      {listError && (
        <div className="error-message" role="alert">
          {listError}
        </div>
      )}

      {!loading && !listError && data?.items.length === 0 && (
        <div className="empty-state">
          <strong>Brak kategorii</strong>
          <p>Zmień filtry lub dodaj pierwszą kategorię.</p>
        </div>
      )}

      {!loading && !listError && data &&
        data.items.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Nazwa</th>
                <th>Opis</th>
                <th>Status</th>
                {canEditCategories && <th>Akcje</th>}
              </tr>
            </thead>

            <tbody>
              {data.items.map(category => (
                <tr key={category.id}>
                  <td>
                    <strong>{category.code}</strong>
                  </td>
                  <td>{category.name}</td>
                  <td>{category.description || '—'}</td>
                  <td>
                    <span
                      className={`status-pill ${
                        category.isActive
                          ? 'active'
                          : 'inactive'
                      }`}
                    >
                      {category.isActive
                        ? 'Aktywna'
                        : 'Nieaktywna'}
                    </span>
                  </td>

                  {canEditCategories && (
                    <td>
                      <div className="product-row-actions">
                        <button
                          type="button"
                          className="button-secondary product-small-button"
                          disabled={actionsDisabled}
                          onClick={() => startEdit(category)}
                        >
                          Edytuj
                        </button>

                        <button
                          type="button"
                          className={
                            category.isActive
                              ? 'product-danger-button'
                              : 'product-activate-button'
                          }
                          disabled={actionsDisabled}
                          onClick={() =>
                            void toggleActive(category)}
                        >
                          {busyId === category.id
                            ? 'Zapisywanie...'
                            : category.isActive
                              ? 'Dezaktywuj'
                              : 'Aktywuj'}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !listError && totalCount > 0 && (
        <div className="pagination">
          <span>
            Strona {page} z {totalPages}
          </span>

          <div className="pagination-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={page <= 1 || actionsDisabled}
              onClick={() =>
                setPage(current =>
                  Math.max(1, current - 1))}
            >
              Poprzednia
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={page >= totalPages || actionsDisabled}
              onClick={() =>
                setPage(current =>
                  Math.min(totalPages, current + 1))}
            >
              Następna
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
