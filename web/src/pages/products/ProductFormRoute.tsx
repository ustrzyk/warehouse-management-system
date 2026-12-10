
import { Link, useNavigate, useParams } from 'react-router'
import ProductCreateForm from './ProductCreateForm'
import ProductEditForm from './ProductEditForm'

type Props = {
  mode: 'create' | 'edit'
  token: string
  canEditProducts: boolean
  onUnauthorized: () => void
}

export default function ProductFormRoute({
  mode,
  token,
  canEditProducts,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()
  const { id } = useParams()

  const productId = Number(id)
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(productId) &&
    productId > 0

  const backPath =
    mode === 'edit' && validId
      ? `/products/${productId}`
      : '/products'

  if (!canEditProducts) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>
        <p>Nie masz uprawnień do modyfikowania produktów.</p>
        <Link className="button-secondary" to="/products">
          Wróć do produktów
        </Link>
      </section>
    )
  }

  if (mode === 'edit' && !validId) {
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
    <div>
      <div className="panel-heading">
        <div>
          <h2>
            {mode === 'create'
              ? 'Nowy produkt'
              : 'Edycja produktu'}
          </h2>
          <p>
            {mode === 'create'
              ? 'Dodaj nowy artykuł do katalogu.'
              : 'Zmień dane wybranego artykułu.'}
          </p>
        </div>

        <Link className="button-secondary" to={backPath}>
          Wróć
        </Link>
      </div>

      {mode === 'create' ? (
        <ProductCreateForm
          token={token}
          onUnauthorized={onUnauthorized}
          onCancel={() => navigate('/products')}
          onSaved={id => {
            navigate(`/products/${id}`, {
              replace: true,
              state: {
                notice: 'Produkt został pomyślnie dodany.',
              },
            })
          }}
        />
      ) : (
        <ProductEditForm
          key={productId}
          productId={productId}
          token={token}
          onUnauthorized={onUnauthorized}
          onCancel={() => navigate(backPath)}
          onSaved={() => {
            navigate(`/products/${productId}`, {
              replace: true,
              state: {
                notice: 'Zmiany produktu zostały zapisane.',
              },
            })
          }}
        />
      )}
    </div>
  )
}
