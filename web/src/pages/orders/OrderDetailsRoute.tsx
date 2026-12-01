
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import OrdersDetails from './OrdersDetails'
import '../receipts/GoodsReceiptsPage.css'

type Props = {
  token: string
  canManageOrders: boolean
  canPick: boolean
  onUnauthorized: () => void
}

export default function OrderDetailsRoute({
  token,
  canManageOrders,
  canPick,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()

  const orderId = Number(id)
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(orderId) &&
    orderId > 0

  const notice = (
    location.state as { notice?: string } | null
  )?.notice

  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator zamówienia</h2>
        <Link className="button-secondary" to="/orders">
          Wróć do zamówień
        </Link>
      </section>
    )
  }

  return (
    <div className="receipts-page">
      {notice && (
        <div className="receipt-success" role="status">
          {notice}
        </div>
      )}

      <OrdersDetails
        key={orderId}
        orderId={orderId}
        token={token}
        canManageOrders={canManageOrders}
        canPick={canPick}
        onUnauthorized={onUnauthorized}
        onClose={() => navigate('/orders')}
      />
    </div>
  )
}
