
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { getUserFacingErrorMessage,
  fetchAllPages,
  readApiError,
  SessionExpiredError,
  type Warehouse,
} from '../shared/goodsReceiptsApi'
import '../receipts/GoodsReceiptsPage.css'

type Props = {
  token: string
  canManageOrders: boolean
  onUnauthorized: () => void
}

// Minimalny kształt odpowiedzi API po utworzeniu zamówienia.
type CreatedOrder = {
  id: number
  number: string
  status: string
}

// Formularz nowego zamówienia: numer, magazyn i opcjonalny klient (pozycje dodaję później).
export default function OrderCreatePage({
  token,
  canManageOrders,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState(0)

  const [number, setNumber] = useState('')
  const [customerName, setCustomerName] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uncertainSave, setUncertainSave] = useState(false)

  const [lookupError, setLookupError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  // Blokuję podwójne wysłanie formularza, zanim stan saving zdąży się odświeżyć.
  const mutationInProgress = useRef(false)

  // Pobieram aktywne magazyny i ustawiam pierwszy, jeśli obecny wybór zniknął.
  useEffect(() => {
    if (!canManageOrders) return

    const controller = new AbortController()

    async function loadWarehouses() {
      setLoading(true)
      setLookupError(null)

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

        setWarehouses([])
        setWarehouseId(0)

        setLookupError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać magazynów.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadWarehouses()

    return () => controller.abort()
  }, [token, canManageOrders, reload, onUnauthorized])

  // Waliduję dane, wysyłam POST i po sukcesie przechodzę do szczegółów zamówienia.
  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canManageOrders ||
      loading ||
      saving ||
      uncertainSave ||
      mutationInProgress.current
    ) {
      return
    }

    // Numer zapisuję wielkimi literami i pilnuję limitów długości jak w API.
    const normalizedNumber = number.trim().toUpperCase()
    const normalizedCustomer = customerName.trim()

    if (
      !normalizedNumber ||
      normalizedNumber.length > 50 ||
      normalizedCustomer.length > 150
    ) {
      setSaveError(
        'Numer zamówienia musi mieć 1–50 znaków, ' +
        'a nazwa klienta maksymalnie 150 znaków.',
      )
      return
    }

    const selectedWarehouse = warehouses.find(
      item => item.id === warehouseId && item.isActive,
    )

    if (!selectedWarehouse) {
      setSaveError('Wybierz aktywny magazyn.')
      return
    }

    mutationInProgress.current = true
    setSaving(true)
    setSaveError(null)

    try {
      const response = await fetch('/api/warehouse-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          number: normalizedNumber,
          warehouseId: selectedWarehouse.id,
          customerName: normalizedCustomer || null,
        }),
      })

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        // Przy błędzie 5xx nie wiem, czy zapis przeszedł, więc blokuję ponowienie.
        if (response.status >= 500) {
          setUncertainSave(true)
        }

        throw new Error(
          await readApiError(
            response,
            'Nie udało się utworzyć zamówienia',
          ),
        )
      }

      const created = await response.json() as CreatedOrder

      if (
        !Number.isSafeInteger(created.id) ||
        created.id <= 0
      ) {
        setUncertainSave(true)

        throw new Error(
          'Serwer potwierdził zapis, ale nie zwrócił ' +
          'prawidłowego identyfikatora zamówienia.',
        )
      }

      navigate(`/orders/${created.id}`, {
        replace: true,
        state: {
          notice:
            `Utworzono zamówienie ${created.number} ` +
            'ze statusem Szkic. Możesz dodać pozycje.',
        },
      })
    } catch (err) {
      // Zerwane połączenie lub zła odpowiedź: zamówienie mogło powstać, więc ostrzegam.
      if (
        err instanceof TypeError ||
        err instanceof SyntaxError
      ) {
        setUncertainSave(true)

        setSaveError(
          'Połączenie zostało przerwane lub odpowiedź ' +
          'serwera jest nieczytelna. Zamówienie mogło ' +
          'zostać utworzone. Sprawdź listę zamówień ' +
          'przed ponowieniem operacji.',
        )
      } else {
        setSaveError(
          getUserFacingErrorMessage(err, 'Wystąpił błąd tworzenia zamówienia.'),
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  // Bez uprawnień do zarządzania pokazuję tylko komunikat i powrót do listy.
  if (!canManageOrders) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>

        <p>
          Zamówienia może tworzyć tylko administrator lub kierownik.
        </p>

        <button
          type="button"
          className="button-secondary"
          onClick={() => navigate('/orders')}
        >
          Wróć do zamówień
        </button>
      </section>
    )
  }

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Nowe zamówienie</h2>
            <p>Produkty dodasz po zapisaniu zamówienia.</p>
          </div>

          <button
            type="button"
            className="button-secondary"
            disabled={saving}
            onClick={() => navigate('/orders')}
          >
            Wróć do listy
          </button>
        </div>

        {lookupError && (
          <div className="error-message" role="alert">
            {lookupError}
          </div>
        )}

        {saveError && (
          <div className="error-message" role="alert">
            {saveError}
          </div>
        )}

        {uncertainSave && (
          <div className="receipt-hint" role="status">
            Sprawdź na liście, czy zamówienie już istnieje,
            zanim zapiszesz je ponownie.
          </div>
        )}

        {loading ? (
          <p>Ładowanie aktywnych magazynów...</p>
        ) : (
          <>
            {warehouses.length === 0 && !lookupError && (
              <p className="receipt-hint">
                Brak aktywnych magazynów. Aktywuj magazyn, aby dodać zamówienie.
              </p>
            )}

            {lookupError && (
              <button
                type="button"
                className="button-secondary"
                onClick={() =>
                  setReload(value => value + 1)}
              >
                Ponów pobieranie magazynów
              </button>
            )}

            <form
              className="receipt-editor"
              onSubmit={event => void createOrder(event)}
            >
              <div className="receipt-fields-grid">
                <div className="receipt-field">
                  <label htmlFor="new-order-number">
                    Numer zamówienia *
                  </label>

                  <input
                    id="new-order-number"
                    required
                    maxLength={50}
                    value={number}
                    disabled={saving || uncertainSave}
                    placeholder="np. ORD-2026-001"
                    onChange={event =>
                      setNumber(event.target.value)}
                  />
                </div>

                <div className="receipt-field">
                  <label htmlFor="new-order-warehouse">
                    Magazyn *
                  </label>

                  <select
                    id="new-order-warehouse"
                    required
                    value={warehouseId}
                    disabled={
                      saving ||
                      uncertainSave ||
                      warehouses.length === 0
                    }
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
                  <label htmlFor="new-order-customer">
                    Klient (opcjonalnie)
                  </label>

                  <input
                    id="new-order-customer"
                    maxLength={150}
                    value={customerName}
                    disabled={saving || uncertainSave}
                    placeholder="np. Firma testowa"
                    onChange={event =>
                      setCustomerName(event.target.value)}
                  />
                </div>
              </div>

              <p className="receipt-hint">
                Numer zamówienia musi być unikalny.
              </p>

              <div className="receipt-actions">
                <button
                  type="submit"
                  className="button-primary"
                  disabled={
                    loading ||
                    saving ||
                    uncertainSave ||
                    lookupError !== null ||
                    !warehouses.some(
                      item => item.id === warehouseId,
                    )
                  }
                >
                  {saving
                    ? 'Tworzenie...'
                    : 'Utwórz zamówienie'}
                </button>

                <button
                  type="button"
                  className="button-secondary"
                  disabled={saving}
                  onClick={() => navigate('/orders')}
                >
                  Anuluj
                </button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
