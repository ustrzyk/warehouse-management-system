
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import './ProductCreateForm.css'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
import ScreenTabs from '../shared/ScreenTabs'
import { useScreenView } from '../shared/useScreenView'

// Opisuję dane dotyczące produktów i partii.
type LookupItem = {
  id: number
  name: string
  isActive: boolean
}

// Opisuję dane dotyczące produktów i partii.
type PagedResult<T> = {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

// Opisuję dane przekazywane do widoku produktów i partii.
type Props = {
  token: string
  onSaved: (id: number) => void
  onCancel: () => void
  onUnauthorized: () => void
}

// Pobieram pozycję.
async function getLookupItems(
  endpoint: string,
  token: string,
  signal: AbortSignal,
): Promise<LookupItem[]> {
  const items: LookupItem[] = []
  let page = 1
  let total: number

  do {
    const response = await fetch(
      `${endpoint}?Page=${page}&PageSize=100&IsActive=true`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal,
      },
    )

    if (response.status === 401) {
      throw new Error('SESSION_EXPIRED')
    }

    if (!response.ok) {
      throw new Error(
        await readApiError(response, 'Błąd pobierania danych'),
      )
    }

    const result =
      await response.json() as PagedResult<LookupItem>

    items.push(...result.items)
    total = result.totalCount

    if (result.items.length === 0) break

    page += 1
  } while (items.length < total)

  return items
}

// Obsługuję produkt.
export default function ProductCreateForm({
  token,
  onSaved,
  onCancel,
  onUnauthorized,
}: Props) {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [ean, setEan] = useState('')
  const [categoryId, setCategoryId] = useState(0)
  const [unitId, setUnitId] = useState(0)

  const [categories, setCategories] = useState<LookupItem[]>([])
  const [units, setUnits] = useState<LookupItem[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lookupReload, setLookupReload] = useState(0)

  // Szybkie dodawanie kategorii.
  const [view, setView] = useScreenView('product')
  const showCategoryForm = view === 'category'
  const [uncertainSave, setUncertainSave] = useState(false)
  const [newCategoryCode, setNewCategoryCode] = useState('')
  const [newCategoryName, setNewCategoryName] = useState('')
  const [newCategoryDescription, setNewCategoryDescription] = useState('')
  const [creatingCategory, setCreatingCategory] = useState(false)
  const [categoryError, setCategoryError] = useState<string | null>(null)
  const [categorySuccess, setCategorySuccess] = useState<string | null>(null)

  // Blokada równoczesnych żądań zapisu.
  const mutationPending = useRef(false)

  // Pobieram dane produktów i partii i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram dane dotyczące produktów i partii.
    async function loadLookups() {
      setLoading(true)
      setError(null)

      try {
        const [categoryItems, unitItems] = await Promise.all([
          getLookupItems(
            '/api/product-categories',
            token,
            controller.signal,
          ),
          getLookupItems(
            '/api/units-of-measure',
            token,
            controller.signal,
          ),
        ])

        if (controller.signal.aborted) return

        setCategories(categoryItems)
        setUnits(unitItems)

        setCategoryId(current =>
          categoryItems.some(item => item.id === current)
            ? current
            : 0,
        )

        setUnitId(current =>
          unitItems.some(item => item.id === current)
            ? current
            : 0,
        )
      } catch (err) {
        if (controller.signal.aborted) return

        if (
          err instanceof Error &&
          err.message === 'SESSION_EXPIRED'
        ) {
          onUnauthorized()
          return
        }

        setError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać kategorii lub jednostek miary.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadLookups()

    return () => controller.abort()
  }, [token, onUnauthorized, lookupReload])

  // Odświeżam dane dotyczące produktów i partii.
  function refreshLookups() {
    setLookupReload(value => value + 1)
  }

  // Obsługuję zdarzenie dotyczące produktów i partii.
  async function handleCreateCategory(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (mutationPending.current) return

    const categoryCode = newCategoryCode.trim().toUpperCase()
    const categoryName = newCategoryName.trim()
    const categoryDescription =
      newCategoryDescription.trim() || null

    setCategoryError(null)
    setCategorySuccess(null)

    if (
      !categoryCode ||
      categoryCode.length > 30 ||
      !categoryName ||
      categoryName.length > 150 ||
      (categoryDescription?.length ?? 0) > 250
    ) {
      setCategoryError(
        'Kod: 1–30 znaków, nazwa: 1–150, opis: maksymalnie 250.',
      )
      return
    }

    mutationPending.current = true
    setCreatingCategory(true)

    try {
      const response = await fetch('/api/product-categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: categoryCode,
          name: categoryName,
          description: categoryDescription,
        }),
      })

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        throw new Error(
          await readApiError(
            response,
            'Nie udało się dodać kategorii',
          ),
        )
      }

      const created = await response.json() as LookupItem

      // Nowa kategoria trafia bezpośrednio na listę.
      setCategories(current => [
        ...current.filter(item => item.id !== created.id),
        created,
      ].sort((a, b) => a.name.localeCompare(b.name, 'pl')))

      // Automatycznie przypisujemy ją do nowego produktu.
      setCategoryId(created.id)

      setNewCategoryCode('')
      setNewCategoryName('')
      setNewCategoryDescription('')
      setView('product')

      setCategorySuccess(
        `Dodano kategorię "${created.name}" i wybrano ją dla produktu.`,
      )
    } catch (err) {
      if (err instanceof TypeError || err instanceof SyntaxError) {
        setCategoryError(
          'Nie wiadomo, czy kategoria została zapisana. ' +
          'Odśwież listę kategorii i sprawdź, zanim spróbujesz ponownie.',
        )
        setView('product')
      } else {
        setCategoryError(
          getUserFacingErrorMessage(err, 'Błąd dodawania kategorii.'),
        )
      }
    } finally {
      mutationPending.current = false
      setCreatingCategory(false)
    }
  }

  // Obsługuję zdarzenie dotyczące produktów i partii.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      mutationPending.current ||
      uncertainSave ||
      loading ||
      showCategoryForm
    ) {
      return
    }

    setError(null)

    if (
      !code.trim() ||
      !name.trim() ||
      categoryId < 1 ||
      unitId < 1
    ) {
      setError(
        'Uzupełnij kod, nazwę, kategorię i jednostkę miary.',
      )
      return
    }

    mutationPending.current = true
    setSaving(true)
    let productSaved = false

    try {
      const response = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: code.trim(),
          name: name.trim(),
          description: description.trim() || null,
          ean: ean.trim() || null,
          productCategoryId: categoryId,
          unitOfMeasureId: unitId,
        }),
      })

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (response.status === 403) {
        throw new Error(
          'Nie masz uprawnień do dodawania produktów.',
        )
      }

      if (!response.ok) {
        throw new Error(
          await readApiError(
            response,
            'Nie udało się dodać produktu',
          ),
        )
      }

      productSaved = true
      setUncertainSave(true)
      const created: unknown = await response.json()
      if (
        typeof created !== 'object' ||
        created === null ||
        !('id' in created) ||
        typeof created.id !== 'number' ||
        !Number.isSafeInteger(created.id) ||
        created.id <= 0
      ) {
        throw new Error('Serwer nie zwrócił numeru nowego produktu.')
      }
      onSaved(created.id)
    } catch (err) {
      setError(
        productSaved
          ? 'Produkt został zapisany, ale nie można otworzyć jego szczegółów. Sprawdź go na liście produktów.'
          : getUserFacingErrorMessage(err, 'Nieznany błąd zapisu.'),
      )
    } finally {
      mutationPending.current = false
      setSaving(false)
    }
  }

  const disabled = loading || saving || creatingCategory

  return (
    <section
      className="product-editor"
      aria-label="Dodawanie produktu"
    >
      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {categoryError && (
        <div className="error-message" role="alert">
          {categoryError}
        </div>
      )}

      {categorySuccess && (
        <div className="product-success" role="status">
          {categorySuccess}
        </div>
      )}

      {loading && (
        <p>Ładowanie kategorii i jednostek miary...</p>
      )}

      {!loading && (categories.length === 0 || units.length === 0) && (
        <p role="status">
          {categories.length === 0 && 'Brak aktywnych kategorii. Dodaj kategorię w zakładce „Nowa kategoria”. '}
          {units.length === 0 && 'Brak aktywnych jednostek miary.'}
        </p>
      )}

      <ScreenTabs active={view} disabled={saving || creatingCategory} tabs={[
        { id: 'product', label: 'Produkt' },
        { id: 'category', label: 'Nowa kategoria' },
      ]} />
      {view === 'product' && <div className="product-editor-actions">
        <button
          type="button"
          className="button-secondary"
          disabled={disabled}
          onClick={refreshLookups}
        >
          Odśwież kategorie i jednostki
        </button>

      </div>}

      {/* Osobny formularz, bez zagnieżdżania formularzy HTML. */}
      {showCategoryForm && (
        <form
          onSubmit={event => void handleCreateCategory(event)}
        >
          <h4>Dodaj kategorię produktu</h4>

          <div className="product-editor-grid">
            <div className="field">
              <label htmlFor="new-category-code">
                Kod kategorii *
              </label>
              <input
                id="new-category-code"
                required
                maxLength={30}
                value={newCategoryCode}
                disabled={creatingCategory}
                placeholder="np. ELEKTRONIKA"
                onChange={event =>
                  setNewCategoryCode(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="new-category-name">
                Nazwa kategorii *
              </label>
              <input
                id="new-category-name"
                required
                maxLength={150}
                value={newCategoryName}
                disabled={creatingCategory}
                placeholder="np. Elektronika"
                onChange={event =>
                  setNewCategoryName(event.target.value)}
              />
            </div>

            <div className="field product-description-field">
              <label htmlFor="new-category-description">
                Opis (opcjonalnie)
              </label>
              <textarea
                id="new-category-description"
                rows={2}
                maxLength={250}
                disabled={creatingCategory}
                value={newCategoryDescription}
                onChange={event =>
                  setNewCategoryDescription(event.target.value)}
              />
            </div>
          </div>

          <div className="product-editor-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={creatingCategory}
              onClick={() => setView('product')}
            >
              Anuluj
            </button>

            <button
              type="submit"
              className="button-primary"
              disabled={creatingCategory}
            >
              {creatingCategory
                ? 'Dodawanie...'
                : 'Zapisz kategorię'}
            </button>
          </div>
        </form>
      )}

      {view === 'product' && <form onSubmit={handleSubmit}>
        <div className="product-editor-grid">
          <div className="field">
            <label htmlFor="create-code">
              Kod produktu *
            </label>
            <input
              id="create-code"
              value={code}
              maxLength={50}
              required
              disabled={disabled}
              placeholder="np. ART-002"
              onChange={event => setCode(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="create-name">
              Nazwa produktu *
            </label>
            <input
              id="create-name"
              value={name}
              maxLength={200}
              required
              disabled={disabled}
              placeholder="np. Produkt testowy"
              onChange={event => setName(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="create-ean">
              EAN
            </label>
            <input
              id="create-ean"
              value={ean}
              maxLength={32}
              disabled={disabled}
              placeholder="Kod kreskowy"
              onChange={event => setEan(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="create-category">
              Kategoria *
            </label>
            <select
              id="create-category"
              value={categoryId}
              required
              disabled={disabled}
              onChange={event =>
                setCategoryId(Number(event.target.value))}
            >
              <option value={0}>Wybierz kategorię</option>
              {categories.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="create-unit">
              Jednostka miary *
            </label>
            <select
              id="create-unit"
              value={unitId}
              required
              disabled={disabled}
              onChange={event =>
                setUnitId(Number(event.target.value))}
            >
              <option value={0}>Wybierz jednostkę</option>
              {units.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field product-description-field">
            <label htmlFor="create-description">
              Opis
            </label>
            <textarea
              id="create-description"
              rows={3}
              maxLength={500}
              value={description}
              disabled={disabled}
              onChange={event =>
                setDescription(event.target.value)}
            />
          </div>
        </div>

        <div className="product-editor-actions">
          <button
            type="button"
            className="button-secondary"
            onClick={onCancel}
            disabled={saving || creatingCategory}
          >
            Anuluj
          </button>

          <button
            type="submit"
            className="button-primary"
            disabled={
              disabled ||
              uncertainSave ||
              showCategoryForm ||
              !categories.length ||
              !units.length ||
              categoryId === 0 ||
              unitId === 0
            }
          >
            {saving ? 'Zapisywanie...' : 'Zapisz produkt'}
          </button>
        </div>
      </form>}
    </section>
  )
}
