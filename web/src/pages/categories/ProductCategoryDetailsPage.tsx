
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
import '../products/ProductDetailsPage.css'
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
  token: string
  canEditCategories: boolean
  onUnauthorized: () => void
}

// Obsługuję produkt.
export default function ProductCategoryDetailsPage({
  token,
  canEditCategories,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const location = useLocation()

  const categoryId = Number(id)
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(categoryId) &&
    categoryId > 0

  const [category, setCategory] = useState<Category | null>(null)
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

        if (!controller.signal.aborted) setCategory(result)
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
  }, [categoryId, validId, token, reload, onUnauthorized])

  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator kategorii</h2>
        <Link className="button-secondary" to="/categories">
          Wróć do kategorii
        </Link>
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Szczegóły kategorii</h2>
        </div>

        <div className="panel-heading-actions">
          <Link className="button-secondary" to="/categories">
            Wróć do listy
          </Link>

          {canEditCategories && category && (
            <Link
              className="button-primary"
              to={`/categories/${category.id}/edit`}
            >
              Edytuj kategorię
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div className="product-success" role="status">
          {notice}
        </div>
      )}

      {loading && <p>Ładowanie kategorii...</p>}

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

      {!loading && !error && category && (
        <div className="product-details-grid">
          <div className="product-details-field">
            <span>Kod kategorii</span>
            <strong>{category.code}</strong>
          </div>

          <div className="product-details-field">
            <span>Nazwa kategorii</span>
            <strong>{category.name}</strong>
          </div>

          <div className="product-details-field">
            <span>Status</span>
            <div>
              <span className={`status-pill ${
                category.isActive ? 'active' : 'inactive'
              }`}>
                {category.isActive ? 'Aktywna' : 'Nieaktywna'}
              </span>
            </div>
          </div>

          <div className="product-details-field product-details-description">
            <span>Opis</span>
            <p>{category.description || 'Brak opisu.'}</p>
          </div>
        </div>
      )}
    </section>
  )
}
