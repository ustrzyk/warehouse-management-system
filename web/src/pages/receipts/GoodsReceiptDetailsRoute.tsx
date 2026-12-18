
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import GoodsReceiptDetails from './GoodsReceiptDetails'
import './GoodsReceiptsPage.css'

// Opisuję dane przekazywane do widoku przyjęć towaru.
type Props = {
  token: string
  canOperateLogistics: boolean
  onUnauthorized: () => void
}

// Obsługuję przyjęcie towaru.
export default function GoodsReceiptDetailsRoute({
  token,
  canOperateLogistics,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const receiptId = Number(id)
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(receiptId) &&
    receiptId > 0

  const notice = (
    location.state as { notice?: string } | null
  )?.notice

  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator przyjęcia</h2>
        <Link className="button-secondary" to="/receipts">
          Wróć do przyjęć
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

      <GoodsReceiptDetails
        key={receiptId}
        receiptId={receiptId}
        token={token}
        canOperateLogistics={canOperateLogistics}
        onUnauthorized={onUnauthorized}
        onClose={() => navigate('/receipts')}
      />
    </div>
  )
}
