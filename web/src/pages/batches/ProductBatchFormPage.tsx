
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { getUserFacingErrorMessage,
  fetchAllPages,
  readApiError,
  SessionExpiredError,
} from '../shared/goodsReceiptsApi'
import {
  type BatchProduct,
  type ProductBatch,
} from './batchTypes'
import '../products/ProductCreateForm.css'

type Props = {
  mode: 'create' | 'edit'
  token: string
  canEditBatches: boolean
  onUnauthorized: () => void
}

// Obsługuję jednym formularzem dodawanie i edycję partii produktu.
export default function ProductBatchFormPage({
  mode,
  token,
  canEditBatches,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()
  const { id } = useParams()
  const batchId = Number(id)

  // Akceptuję tylko dodatnie całkowite id z adresu URL.
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(batchId) &&
    batchId > 0

  // Trzymam w stanie wczytaną partię i wartości pól formularza.
  const [batch, setBatch] = useState<ProductBatch | null>(null)
  const [products, setProducts] = useState<BatchProduct[]>([])
  const [productId, setProductId] = useState(0)
  const [batchNumber, setBatchNumber] = useState('')
  const [productionDate, setProductionDate] = useState('')
  const [expirationDate, setExpirationDate] = useState('')
  const [isActive, setIsActive] = useState(true)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  // Ustawiam, gdy nie wiem, czy zapis się udał; wtedy blokuję ponowne wysłanie.
  const [uncertainSave, setUncertainSave] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const mutationPending = useRef(false)

  // Przy dodawaniu pobieram aktywne produkty, a przy edycji dane partii do formularza.
  useEffect(() => {
    if (!canEditBatches) return
    if (mode === 'edit' && !validId) return

    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setLoadError(null)

      try {
        if (mode === 'create') {
          const items = await fetchAllPages<BatchProduct>(
            '/api/products?IsActive=true',
            token,
            controller.signal,
          )

          if (controller.signal.aborted) return

          setProducts(
            items.sort((a, b) =>
              a.code.localeCompare(b.code, 'pl-PL')),
          )
        } else {
          const response = await fetch(
            `/api/product-batches/${batchId}`,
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
                'Nie udało się pobrać partii',
              ),
            )
          }

          const result =
            await response.json() as ProductBatch

          if (controller.signal.aborted) return

          setBatch(result)
          setProductId(result.productId)
          setBatchNumber(result.batchNumber)
          setProductionDate(result.productionDate ?? '')
          setExpirationDate(result.expirationDate ?? '')
          setIsActive(result.isActive)
        }
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setLoadError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać danych.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void load()
    return () => controller.abort()
  }, [
    mode, batchId, validId, canEditBatches,
    token, reload, onUnauthorized,
  ])

  // Waliduję formularz i wysyłam POST (nowa partia) albo PUT (edycja).
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canEditBatches ||
      loading ||
      saving ||
      uncertainSave ||
      mutationPending.current ||
      (mode === 'edit' && (!validId || !batch))
    ) {
      return
    }

    // Numer partii zapisuję zawsze wielkimi literami, bez spacji na brzegach.
    const number = batchNumber.trim().toUpperCase()

    if (mode === 'create' && productId <= 0) {
      setSaveError('Wybierz produkt.')
      return
    }

    if (!number || number.length > 100) {
      setSaveError('Numer partii musi mieć od 1 do 100 znaków.')
      return
    }

    // Daty mają format RRRR-MM-DD, więc mogę porównać je jak tekst.
    if (
      productionDate &&
      expirationDate &&
      productionDate > expirationDate
    ) {
      setSaveError(
        'Data produkcji nie może być późniejsza ' +
        'od daty ważności.',
      )
      return
    }

    mutationPending.current = true
    setSaving(true)
    setSaveError(null)

    try {
      const response = await fetch(
        mode === 'edit'
          ? `/api/product-batches/${batchId}`
          : '/api/product-batches',
        {
          method: mode === 'edit' ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ...(mode === 'create' ? { productId } : {}),
            batchNumber: number,
            productionDate: productionDate || null,
            expirationDate: expirationDate || null,
            ...(mode === 'edit' ? { isActive } : {}),
          }),
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        // Błąd 5xx nie wyklucza, że partia jednak się zapisała.
        if (response.status >= 500) {
          setUncertainSave(true)
        }

        throw new Error(
          await readApiError(
            response,
            'Nie udało się zapisać partii',
          ),
        )
      }

      const saved =
        await response.json() as ProductBatch

      if (
        !Number.isSafeInteger(saved.id) ||
        saved.id <= 0
      ) {
        setUncertainSave(true)
        throw new Error(
          'Zapis mógł się powieść, ale serwer nie ' +
          'zwrócił poprawnego identyfikatora.',
        )
      }

      // Po zapisie przechodzę do szczegółów partii z komunikatem o sukcesie.
      navigate(`/batches/${saved.id}`, {
        replace: true,
        state: {
          notice: mode === 'create'
            ? 'Partia została utworzona.'
            : 'Zmiany partii zostały zapisane.',
        },
      })
    } catch (err) {
      // Zerwane połączenie lub nieczytelna odpowiedź oznaczają niepewny wynik zapisu.
      if (
        err instanceof TypeError ||
        err instanceof SyntaxError
      ) {
        setUncertainSave(true)
        setSaveError(
          'Utracono połączenie lub odpowiedź serwera ' +
          'jest nieczytelna. Zapis mógł się powieść. ' +
          'Sprawdź partię na liście przed ponowieniem.',
        )
      } else {
        setSaveError(
          getUserFacingErrorMessage(err, 'Błąd zapisywania partii.'),
        )
      }
    } finally {
      mutationPending.current = false
      setSaving(false)
    }
  }

  // Bez uprawnień do edycji nie pokazuję formularza.
  if (!canEditBatches) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>
        <p>Partie może zmieniać tylko administrator lub kierownik.</p>
        <Link className="button-secondary" to="/batches">
          Wróć do listy
        </Link>
      </section>
    )
  }

  if (mode === 'edit' && !validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator partii</h2>
        <Link className="button-secondary" to="/batches">
          Wróć do listy
        </Link>
      </section>
    )
  }

  if (loading || loadError) {
    return (
      <section className="panel">
        <h2>
          {mode === 'create'
            ? 'Dodawanie partii'
            : 'Edycja partii'}
        </h2>

        {loading && <p>Pobieranie danych...</p>}

        {loadError && (
          <>
            <div className="error-message" role="alert">
              {loadError}
            </div>
            <button
              type="button"
              className="button-secondary"
              onClick={() => setReload(value => value + 1)}
            >
              Spróbuj ponownie
            </button>
          </>
        )}

        <Link className="button-secondary" to="/batches">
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
              ? 'Nowa partia produktu'
              : `Edycja partii ${batch?.batchNumber}`}
          </h2>
        </div>

        <Link className="button-secondary" to="/batches">
          Wróć do listy
        </Link>
      </div>

      <div className="product-editor">
        {saveError && (
          <div className="error-message" role="alert">
            {saveError}
          </div>
        )}

        {uncertainSave && (
          <p>
            <Link to="/batches">
              Sprawdź aktualny stan na liście partii
            </Link>
          </p>
        )}

        <form onSubmit={event => void handleSubmit(event)}>
          <div className="product-editor-grid">
            <div className="field">
              <label htmlFor="batch-product-select">
                Produkt *
              </label>

              {mode === 'create' ? (
                <select
                  id="batch-product-select"
                  required
                  value={productId || ''}
                  disabled={saving || uncertainSave}
                  onChange={event =>
                    setProductId(Number(event.target.value))}
                >
                  <option value="">Wybierz produkt</option>
                  {products.map(product => (
                    <option
                      value={product.id}
                      key={product.id}
                    >
                      {product.code} — {product.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="batch-product-select"
                  value={
                    `${batch?.productCode ?? ''} — ` +
                    `${batch?.productName ?? ''}`
                  }
                  readOnly
                />
              )}
            </div>

            <div className="field">
              <label htmlFor="batch-number">
                Numer partii *
              </label>
              <input
                id="batch-number"
                required
                maxLength={100}
                value={batchNumber}
                disabled={saving || uncertainSave}
                onChange={event =>
                  setBatchNumber(event.target.value)}
                placeholder="np. LOT-2026-001"
              />
            </div>

            <div className="field">
              <label htmlFor="batch-production">
                Data produkcji
              </label>
              <input
                id="batch-production"
                type="date"
                value={productionDate}
                disabled={saving || uncertainSave}
                onChange={event =>
                  setProductionDate(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="batch-expiration">
                Data ważności
              </label>
              <input
                id="batch-expiration"
                type="date"
                value={expirationDate}
                disabled={saving || uncertainSave}
                onChange={event =>
                  setExpirationDate(event.target.value)}
              />
            </div>

            {mode === 'edit' && (
              <div className="field">
                <label htmlFor="batch-active">
                  Status partii
                </label>

                <select
                  id="batch-active"
                  value={isActive ? 'active' : 'inactive'}
                  disabled={saving || uncertainSave}
                  onChange={event =>
                    setIsActive(
                      event.target.value === 'active',
                    )}
                >
                  <option value="active">Aktywna</option>
                  <option value="inactive">Nieaktywna</option>
                </select>
              </div>
            )}
          </div>

          {mode === 'create' && products.length === 0 && (
            <p className="results-info">
              Brak aktywnych produktów. Najpierw dodaj
              lub aktywuj produkt w katalogu.
            </p>
          )}

          <div className="product-editor-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={saving}
              onClick={() => navigate('/batches')}
            >
              Anuluj
            </button>

            <button
              type="submit"
              className="button-primary"
              disabled={
                saving ||
                uncertainSave ||
                (mode === 'create' && products.length === 0)
              }
            >
              {saving
                ? 'Zapisywanie...'
                : mode === 'create'
                  ? 'Dodaj partię'
                  : 'Zapisz zmiany'}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
