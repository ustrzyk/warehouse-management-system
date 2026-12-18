
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
import {
  formatBatchDate,
  type ProductBatch,
} from './batchTypes'
import '../products/ProductDetailsPage.css'
import '../products/ProductCreateForm.css'

type Props = {
  token: string
  canEditBatches: boolean
  onUnauthorized: () => void
}

// Pokazuję szczegóły jednej partii; edycję udostępniam tylko uprawnionym.
export default function ProductBatchDetailsPage({
  token,
  canEditBatches,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const location = useLocation()

  const batchId = Number(id)
  // Sprawdzam, czy id z adresu to dodatnia liczba całkowita.
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(batchId) &&
    batchId > 0

  // Odczytuję komunikat przekazany z formularza po zapisie partii.
  const notice = (
    location.state as { notice?: string } | null
  )?.notice

  const [batch, setBatch] = useState<ProductBatch | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  // Pobieram partię przy zmianie id lub ponowieniu; przerywam stare żądanie.
  useEffect(() => {
    if (!validId) return

    const controller = new AbortController()

    async function loadBatch() {
      setLoading(true)
      setError(null)
      setBatch(null)

      try {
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

        // Przy wygasłej sesji od razu wylogowuję użytkownika.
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

        if (!controller.signal.aborted) {
          setBatch(result)
        }
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania partii.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadBatch()
    return () => controller.abort()
  }, [batchId, validId, token, reload, onUnauthorized])

  // Przy błędnym id nie pytam API, tylko pokazuję komunikat.
  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator partii</h2>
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
          <h2>Szczegóły partii</h2>
        </div>

        <div className="panel-heading-actions">
          <Link className="button-secondary" to="/batches">
            Wróć do listy
          </Link>

          {canEditBatches && batch && (
            <Link
              className="button-primary"
              to={`/batches/${batch.id}/edit`}
            >
              Edytuj partię
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div className="product-success" role="status">
          {notice}
        </div>
      )}

      {loading && <p>Ładowanie partii...</p>}

      {error && (
        <>
          <div className="error-message" role="alert">
            {error}
          </div>

          <button
            type="button"
            className="button-secondary"
            onClick={() => setReload(current => current + 1)}
          >
            Spróbuj ponownie
          </button>
        </>
      )}

      {!loading && !error && batch && (
        <div className="product-details-grid">
          <div className="product-details-field">
            <span>Numer partii</span>
            <strong>{batch.batchNumber}</strong>
          </div>

          <div className="product-details-field">
            <span>Produkt</span>
            <strong>
              {batch.productCode} — {batch.productName}
            </strong>
            <small>
              <Link to={`/products/${batch.productId}`}>
                Przejdź do produktu
              </Link>
            </small>
          </div>

          <div className="product-details-field">
            <span>Data produkcji</span>
            <strong>
              {formatBatchDate(batch.productionDate)}
            </strong>
          </div>

          <div className="product-details-field">
            <span>Data ważności</span>
            <strong>
              {formatBatchDate(batch.expirationDate)}
            </strong>
          </div>

          <div className="product-details-field">
            <span>Status partii</span>
            <span
              className={
                `status-pill ${
                  batch.isActive ? 'active' : 'inactive'
                }`
              }
            >
              {batch.isActive ? 'Aktywna' : 'Nieaktywna'}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
