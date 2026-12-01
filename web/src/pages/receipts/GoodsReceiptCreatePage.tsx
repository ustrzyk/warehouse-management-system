
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  fetchAllPages,
  readApiError,
  SessionExpiredError,
  type GoodsReceipt,
  type Warehouse,
} from '../shared/goodsReceiptsApi'
import './GoodsReceiptsPage.css'

type Props = {
  token: string
  canOperateLogistics: boolean
  onUnauthorized: () => void
}

export default function GoodsReceiptCreatePage({
  token,
  canOperateLogistics,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState(0)
  const [number, setNumber] = useState('')
  const [supplier, setSupplier] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uncertainSave, setUncertainSave] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const mutationInProgress = useRef(false)

  useEffect(() => {
    if (!canOperateLogistics) return

    const controller = new AbortController()

    async function loadWarehouses() {
      setLoading(true)
      setError(null)

      try {
        const result = await fetchAllPages<Warehouse>(
          '/api/warehouses',
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        const active = result.filter(item => item.isActive)

        setWarehouses(active)
        setWarehouseId(current =>
          active.some(item => item.id === current)
            ? current
            : (active[0]?.id ?? 0),
        )
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setError(
          err instanceof Error
            ? err.message
            : 'Nie udało się pobrać magazynów.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadWarehouses()
    return () => controller.abort()
  }, [token, canOperateLogistics, reload, onUnauthorized])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canOperateLogistics ||
      loading ||
      saving ||
      uncertainSave ||
      mutationInProgress.current
    ) {
      return
    }

    const normalizedNumber = number.trim().toUpperCase()
    const normalizedSupplier = supplier.trim()

    if (
      !normalizedNumber ||
      normalizedNumber.length > 50 ||
      normalizedSupplier.length > 150 ||
      !warehouses.some(item => item.id === warehouseId)
    ) {
      setError('Sprawdź numer dokumentu, dostawcę i magazyn.')
      return
    }

    mutationInProgress.current = true
    setSaving(true)
    setError(null)

    try {
      const response = await fetch('/api/goods-receipts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          number: normalizedNumber,
          warehouseId,
          supplierName: normalizedSupplier || null,
        }),
      })

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        if (response.status >= 500) {
          setUncertainSave(true)
        }

        throw new Error(
          await readApiError(
            response,
            'Nie udało się utworzyć przyjęcia',
          ),
        )
      }

      const created = await response.json() as GoodsReceipt

      navigate(`/receipts/${created.id}`, {
        replace: true,
        state: {
          notice:
            `Utworzono przyjęcie ${created.number}. ` +
            'Możesz teraz dodać pozycje dokumentu.',
        },
      })
    } catch (err) {
      if (err instanceof TypeError) {
        setUncertainSave(true)
        setError(
          'Połączenie zostało przerwane. Dokument mógł zostać utworzony. ' +
          'Sprawdź listę przyjęć przed ponowieniem operacji.',
        )
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Błąd tworzenia przyjęcia.',
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  if (!canOperateLogistics) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>
        <p>Nie masz uprawnień do tworzenia przyjęć.</p>
        <Link className="button-secondary" to="/receipts">
          Wróć do przyjęć
        </Link>
      </section>
    )
  }

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Nowe przyjęcie towaru</h2>
            <p>
              Utwórz dokument ze statusem Szkic.
              Produkty dodasz w następnym kroku.
            </p>
          </div>

          <Link className="button-secondary" to="/receipts">
            Wróć do listy
          </Link>
        </div>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className="receipt-muted">
            Pobieranie magazynów...
          </p>
        ) : (
          <div className="receipt-editor">
            {warehouses.length === 0 && !error && (
              <p className="receipt-hint">
                Brak aktywnych magazynów.
                Nie można utworzyć przyjęcia.
              </p>
            )}

            {error && !uncertainSave && warehouses.length === 0 && (
              <button
                type="button"
                className="button-secondary"
                onClick={() => setReload(value => value + 1)}
              >
                Ponów pobieranie magazynów
              </button>
            )}

            <form onSubmit={event => void handleSubmit(event)}>
              <div className="receipt-fields-grid">
                <div className="receipt-field">
                  <label htmlFor="new-receipt-number">
                    Numer dokumentu *
                  </label>
                  <input
                    id="new-receipt-number"
                    required
                    maxLength={50}
                    value={number}
                    disabled={saving || uncertainSave}
                    placeholder="np. GR-2026-001"
                    onChange={event =>
                      setNumber(event.target.value)}
                  />
                </div>

                <div className="receipt-field">
                  <label htmlFor="new-receipt-warehouse">
                    Magazyn *
                  </label>
                  <select
                    id="new-receipt-warehouse"
                    value={warehouseId}
                    required
                    disabled={saving || uncertainSave}
                    onChange={event =>
                      setWarehouseId(Number(event.target.value))}
                  >
                    <option value={0}>
                      Wybierz magazyn
                    </option>

                    {warehouses.map(warehouse => (
                      <option
                        key={warehouse.id}
                        value={warehouse.id}
                      >
                        {warehouse.code} — {warehouse.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="receipt-field receipt-field-full">
                  <label htmlFor="new-receipt-supplier">
                    Dostawca (opcjonalnie)
                  </label>
                  <input
                    id="new-receipt-supplier"
                    maxLength={150}
                    value={supplier}
                    disabled={saving || uncertainSave}
                    placeholder="np. Dostawca testowy"
                    onChange={event =>
                      setSupplier(event.target.value)}
                  />
                </div>
              </div>

              <p className="receipt-hint">
                Utworzenie dokumentu nie zatwierdza jeszcze
                przyjęcia ani nie tworzy palety LE.
              </p>

              <div className="receipt-actions">
                <button
                  type="submit"
                  className="button-primary"
                  disabled={
                    saving ||
                    uncertainSave ||
                    warehouses.length === 0 ||
                    warehouseId === 0
                  }
                >
                  {saving
                    ? 'Zapisywanie...'
                    : 'Utwórz przyjęcie'}
                </button>

                <button
                  type="button"
                  className="button-secondary"
                  disabled={saving}
                  onClick={() => navigate('/receipts')}
                >
                  Anuluj
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  )
}
