
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
import './ProductDetailsPage.css'

// Opisuję dane dotyczące produktów i partii.
type ProductDetail = {
  id: number
  code: string
  name: string
  description: string | null
  ean: string | null
  productCategoryId: number
  productCategoryCode: string
  productCategoryName: string
  unitOfMeasureId: number
  unitOfMeasureCode: string
  unitOfMeasureName: string
  unitOfMeasureSymbol: string
  isActive: boolean
}

// Opisuję dane przekazywane do widoku produktów i partii.
type Props = {
  token: string
  canEditProducts: boolean
  onUnauthorized: () => void
}

// Obsługuję produkt.
export default function ProductDetailsPage({
  token,
  canEditProducts,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const location = useLocation()

  const productId = Number(id)
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(productId) &&
    productId > 0

  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const notice = (
    location.state as { notice?: string } | null
  )?.notice

  // Pobieram dane produktów i partii i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (!validId) return

    const controller = new AbortController()

    // Pobieram produkt.
    async function loadProduct() {
      setLoading(true)
      setError(null)
      setProduct(null)

      try {
        const response = await fetch(
          `/api/products/${productId}`,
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
              'Nie udało się pobrać produktu',
            ),
          )
        }

        const result = await response.json() as ProductDetail

        if (!controller.signal.aborted) {
          setProduct(result)
        }
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania szczegółów produktu.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadProduct()

    return () => controller.abort()
  }, [productId, validId, token, reload, onUnauthorized])

  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator produktu</h2>
        <Link className="button-secondary" to="/products">
          Wróć do produktów
        </Link>
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Szczegóły produktu</h2>
        </div>

        <div className="panel-heading-actions">
          <Link className="button-secondary" to="/products">
            Wróć do listy
          </Link>

          {canEditProducts && product && (
            <Link
              className="button-primary"
              to={`/products/${product.id}/edit`}
            >
              Edytuj produkt
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div className="product-success" role="status">
          {notice}
        </div>
      )}

      {loading && (
        <p role="status">Pobieranie danych produktu...</p>
      )}

      {error && (
        <>
          <div className="error-message" role="alert">
            {error}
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

      {!loading && !error && product && (
        <div className="product-details-grid">
          <div className="product-details-field">
            <span>Kod produktu</span>
            <strong>{product.code}</strong>
          </div>

          <div className="product-details-field">
            <span>Nazwa produktu</span>
            <strong>{product.name}</strong>
          </div>

          <div className="product-details-field">
            <span>Kategoria</span>
            <strong>{product.productCategoryName}</strong>
            <small>{product.productCategoryCode}</small>
          </div>

          <div className="product-details-field">
            <span>Jednostka miary</span>
            <strong>
              {product.unitOfMeasureName}
              {' '}({product.unitOfMeasureSymbol})
            </strong>
            <small>{product.unitOfMeasureCode}</small>
          </div>

          <div className="product-details-field">
            <span>EAN</span>
            <strong>{product.ean || '—'}</strong>
          </div>

          <div className="product-details-field">
            <span>Status</span>
            <div>
              <span
                className={`status-pill ${
                  product.isActive ? 'active' : 'inactive'
                }`}
              >
                {product.isActive ? 'Aktywny' : 'Nieaktywny'}
              </span>
            </div>
          </div>

          <div className="product-details-field product-details-description">
            <span>Opis</span>
            <p>{product.description || 'Brak opisu.'}</p>
          </div>
        </div>
      )}
    </section>
  )
}
