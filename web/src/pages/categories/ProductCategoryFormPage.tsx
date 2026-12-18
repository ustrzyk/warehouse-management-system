
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
import '../products/ProductCreateForm.css'
import '../products/ProductsPage.css'

// Opisuję dane dotyczące produktów i partii.
type Category = {
  id: number
  code: string
  name: string
  description: string | null
  isActive: boolean
}

// Opisuję dane przekazywane do widoku produktów i partii.
type Props = {
  mode: 'create' | 'edit'
  token: string
  canEditCategories: boolean
  onUnauthorized: () => void
}

// Obsługuję produkt.
export default function ProductCategoryFormPage({
  mode,
  token,
  canEditCategories,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()
  const { id } = useParams()
  const categoryId = Number(id)

  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(categoryId) &&
    categoryId > 0

  const [category, setCategory] = useState<Category | null>(null)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const [loading, setLoading] = useState(mode === 'edit')
  const [saving, setSaving] = useState(false)
  const [uncertainSave, setUncertainSave] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const mutationInProgress = useRef(false)

  // Pobieram dane produktów i partii i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (mode !== 'edit' || !validId || !canEditCategories) return

    const controller = new AbortController()

    // Pobieram dane dotyczące produktów i partii.
    async function loadCategory() {
      setLoading(true)
      setError(null)
      setCategory(null)

      try {
        const response = await fetch(
          `/api/product-categories/${categoryId}`,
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
            await readApiError(
              response,
              'Nie udało się pobrać kategorii',
            ),
          )
        }

        const result = await response.json() as Category

        if (controller.signal.aborted) return

        setCategory(result)
        setCode(result.code)
        setName(result.name)
        setDescription(result.description ?? '')
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania kategorii.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadCategory()
    return () => controller.abort()
  }, [
    mode,
    validId,
    categoryId,
    canEditCategories,
    token,
    reload,
    onUnauthorized,
  ])

  // Obsługuję zdarzenie dotyczące produktów i partii.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canEditCategories ||
      saving ||
      uncertainSave ||
      mutationInProgress.current ||
      (mode === 'edit' && !category)
    ) {
      return
    }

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
      setError(
        'Kod: 1–30 znaków, nazwa: 1–150, opis: maksymalnie 250.',
      )
      return
    }

    mutationInProgress.current = true
    setSaving(true)
    setError(null)

    try {
      const response = await fetch(
        mode === 'edit'
          ? `/api/product-categories/${categoryId}`
          : '/api/product-categories',
        {
          method: mode === 'edit' ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            code: normalizedCode,
            name: normalizedName,
            description: normalizedDescription,
            ...(mode === 'edit'
              ? { isActive: category!.isActive }
              : {}),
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

      const saved = await response.json() as Category

      navigate(`/categories/${saved.id}`, {
        replace: true,
        state: {
          notice: mode === 'edit'
            ? 'Zmiany kategorii zostały zapisane.'
            : 'Dodano kategorię.',
        },
      })
    } catch (err) {
      if (err instanceof TypeError) {
        setUncertainSave(true)
        setError(
          'Połączenie zostało przerwane. Nie wiadomo, czy zapis się powiódł. ' +
          'Sprawdź dane kategorii przed ponowieniem operacji.',
        )
      } else {
        setError(
          getUserFacingErrorMessage(err, 'Błąd zapisywania kategorii.'),
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  if (!canEditCategories) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>
        <p>Kategorie może zmieniać tylko administrator lub kierownik.</p>
        <Link className="button-secondary" to="/categories">
          Wróć do kategorii
        </Link>
      </section>
    )
  }

  if (mode === 'edit' && !validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator kategorii</h2>
        <Link className="button-secondary" to="/categories">
          Wróć do kategorii
        </Link>
      </section>
    )
  }

  const backPath =
    mode === 'edit' ? `/categories/${categoryId}` : '/categories'

  if (mode === 'edit' && (loading || !category)) {
    return (
      <section className="panel">
        <h2>Edycja kategorii</h2>

        {loading && <p>Ładowanie danych kategorii...</p>}

        {error && (
          <div className="error-message" role="alert">{error}</div>
        )}

        {!loading && error && (
          <button
            type="button"
            className="button-secondary"
            onClick={() => setReload(value => value + 1)}
          >
            Ponów pobieranie
          </button>
        )}

        <Link className="button-secondary" to="/categories">
          Wróć do listy
        </Link>
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>
            {mode === 'create'
              ? 'Nowa kategoria'
              : `Edytuj kategorię ${category?.code}`}
          </h2>
        </div>

        <Link className="button-secondary" to={backPath}>
          Wróć
        </Link>
      </div>

      <div className="product-editor">
        {error && (
          <div className="error-message" role="alert">{error}</div>
        )}

        <form onSubmit={event => void handleSubmit(event)}>
          <div className="product-editor-grid">
            <div className="field">
              <label htmlFor="category-code">Kod kategorii *</label>
              <input
                id="category-code"
                required
                maxLength={30}
                value={code}
                disabled={saving || uncertainSave}
                onChange={event => setCode(event.target.value)}
                placeholder="np. AGRO"
              />
            </div>

            <div className="field">
              <label htmlFor="category-name">Nazwa kategorii *</label>
              <input
                id="category-name"
                required
                maxLength={150}
                value={name}
                disabled={saving || uncertainSave}
                onChange={event => setName(event.target.value)}
                placeholder="np. Artykuły rolnicze"
              />
            </div>

            <div className="field product-description-field">
              <label htmlFor="category-description">Opis</label>
              <textarea
                id="category-description"
                rows={3}
                maxLength={250}
                value={description}
                disabled={saving || uncertainSave}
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
              onClick={() => navigate(backPath)}
            >
              Anuluj
            </button>

            <button
              type="submit"
              className="button-primary"
              disabled={saving || uncertainSave}
            >
              {saving
                ? 'Zapisywanie...'
                : mode === 'create'
                  ? 'Dodaj kategorię'
                  : 'Zapisz zmiany'}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
