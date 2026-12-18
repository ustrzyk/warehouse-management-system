
import { useEffect, useRef, useState, type FormEvent } from 'react'
import PageNavigation from '../shared/PageNavigation'
import { useScreenView } from '../shared/useScreenView'
import { usePagination } from '../shared/usePagination'
import { getUserFacingErrorMessage,
  fetchAllPages,
  formatDate,
  readApiError,
  SessionExpiredError,
} from '../shared/goodsReceiptsApi'

type OrderLine = {
  id: number
  productId: number
  productCode: string
  productName: string
  unitOfMeasureSymbol: string
  productBatchId: number | null
  batchNumber: string | null
  quantityRequested: number
}

type Pallet = {
  id: number
  code: string
  status: string
  storageLocationCode: string | null
}

type PalletItem = {
  id: number
  logisticUnitId: number
  productId: number
  productCode: string
  productName: string
  productBatchId: number | null
  batchNumber: string | null
  quantity: number
}

// Pojedyncze pobranie z palety zapisane w historii kompletacji zamówienia.
type Pick = {
  id: number
  requestId: string
  warehouseOrderId: number
  warehouseOrderItemId: number
  logisticUnitId: number
  logisticUnitItemId: number
  logisticUnitCode: string
  productCode: string
  batchNumber: string | null
  sourceLocationCode: string
  quantity: number
  pickedAtUtc: string
}

type Props = {
  orderId: number
  status: string
  items: OrderLine[]
  token: string
  canPick: boolean
  refreshKey: number
  onUnauthorized: () => void
  onChanged: () => void
  onBusyChange: (busy: boolean) => void
}

// Formatuję ilość po polsku, z maksymalnie trzema miejscami po przecinku.
function formatQty(value: number) {
  return value.toLocaleString('pl-PL', {
    maximumFractionDigits: 3,
  })
}

// Panel kompletacji: postęp pozycji, pobieranie towaru z palet i historia pobrań.
export default function OrderPickingPanel({
  orderId,
  status,
  items,
  token,
  canPick,
  refreshKey,
  onUnauthorized,
  onChanged,
  onBusyChange,
}: Props) {
  const [picks, setPicks] = useState<Pick[]>([])
  const [view, setView] = useScreenView('progress')
  const linePage = usePagination(items)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyReady, setHistoryReady] = useState(false)
  const [reload, setReload] = useState(0)

  // Stan formularza pobrania: wybrana pozycja, zeskanowana paleta i ilość.
  const [lineId, setLineId] = useState(0)
  const [palletCode, setPalletCode] = useState('')
  const [pallet, setPallet] = useState<Pallet | null>(null)
  const [palletItems, setPalletItems] = useState<PalletItem[]>([])
  const [palletItemId, setPalletItemId] = useState(0)
  const [quantity, setQuantity] = useState('1')

  const [searching, setSearching] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Przy niepewnym wyniku żądania sieciowego
  // ponawiamy je z tym samym RequestId.
  const pendingRequest = useRef<{
    key: string
    requestId: string
  } | null>(null)

  // Historia pobrań jest źródłem danych o postępie.
  useEffect(() => {
    const controller = new AbortController()

    async function loadHistory() {
      setHistoryLoading(true)
      setHistoryReady(false)
      setError(null)

      try {
        const result = await fetchAllPages<Pick>(
          `/api/warehouse-orders/${orderId}/picks`,
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        setPicks(result)
        setHistoryReady(true)
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setError(getUserFacingErrorMessage(err, 'Nie udało się pobrać historii kompletacji.'))
      } finally {
        if (!controller.signal.aborted) {
          setHistoryLoading(false)
        }
      }
    }

    void loadHistory()
    return () => controller.abort()
  }, [orderId, token, reload, refreshKey, onUnauthorized])

  // Sumuję wszystkie pobrania przypisane do danej pozycji zamówienia.
  function pickedQuantity(itemId: number) {
    return picks
      .filter(pick => pick.warehouseOrderItemId === itemId)
      .reduce((sum, pick) => sum + pick.quantity, 0)
  }

  // Liczę, ile jeszcze zostało do pobrania (nigdy poniżej zera).
  function remainingQuantity(line: OrderLine) {
    return Math.max(
      0,
      line.quantityRequested - pickedQuantity(line.id),
    )
  }

  const selectedLine = items.find(item => item.id === lineId)
  const remaining = selectedLine
    ? remainingQuantity(selectedLine)
    : 0

  // Z palety zostawiam tylko pozycje z tym samym produktem, pasującą partią i dodatnią ilością.
  const matchingPalletItems = selectedLine
    ? palletItems.filter(item =>
        item.productId === selectedLine.productId &&
        (
          selectedLine.productBatchId === null ||
          selectedLine.productBatchId === item.productBatchId
        ) &&
        item.quantity > 0
      )
    : []

  const selectedPalletItem = matchingPalletItems.find(
    item => item.id === palletItemId,
  )

  // Historię pokazuję od najnowszego pobrania.
  const sortedHistory = [...picks].sort((a, b) =>
    b.pickedAtUtc.localeCompare(a.pickedAtUtc),
  )
  const historyPage = usePagination(sortedHistory)

  // Szukam palety po pełnym kodzie LE i pobieram jej zawartość, jeśli jest odłożona.
  async function searchPallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!canPick || status !== 'Released' || searching || working) {
      return
    }

    const code = palletCode.trim().toUpperCase()

    setError(null)
    setSuccess(null)
    setPallet(null)
    setPalletItems([])
    setPalletItemId(0)

    if (!code || code.length > 50) {
      setError('Wprowadź pełny numer palety LE.')
      return
    }

    setSearching(true)

    try {
      const results = await fetchAllPages<Pallet>(
        `/api/logistic-units?Search=${encodeURIComponent(code)}`,
        token,
        new AbortController().signal,
      )

      // Wyszukiwanie jest częściowe, więc wybieram dokładne dopasowanie kodu.
      const found = results.find(
        item => item.code.toUpperCase() === code,
      )

      if (!found) {
        throw new Error('Nie znaleziono palety o podanym numerze LE.')
      }

      if (found.status !== 'Stored' || !found.storageLocationCode) {
        throw new Error(
          'Możesz użyć tylko palety odłożonej w magazynie.',
        )
      }

      const response = await fetch(
        `/api/logistic-units/${found.id}/items`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        throw new Error(await readApiError(
          response,
          'Nie udało się pobrać zawartości palety',
        ))
      }

      const positions = await response.json() as PalletItem[]

      setPallet(found)
      setPalletItems(positions)
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        onUnauthorized()
        return
      }

      setError(getUserFacingErrorMessage(err, 'Błąd wyszukiwania palety.'))
    } finally {
      setSearching(false)
    }
  }

  // Waliduję ilość, pytam o potwierdzenie i zapisuję pobranie z palety.
  async function confirmPick(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!canPick || status !== 'Released' ||
        working || searching || !historyReady ||
        !selectedLine || !selectedPalletItem || !pallet) {
      return
    }

    // Akceptuję przecinek jako separator i maksymalnie trzy miejsca po przecinku.
    const raw = quantity.trim().replace(',', '.')
    const amount = Number(raw)

    if (!/^\d{1,15}(\.\d{1,3})?$/.test(raw) ||
        !Number.isFinite(amount) || amount <= 0) {
      setError(
        'Podaj dodatnią ilość z maksymalnie trzema miejscami po przecinku.',
      )
      return
    }

    if (amount > remaining) {
      setError(
        `Do pobrania pozostało tylko ${formatQty(remaining)} ` +
        `${selectedLine.unitOfMeasureSymbol}.`,
      )
      return
    }

    if (amount > selectedPalletItem.quantity) {
      setError(
        `Na wybranej pozycji palety dostępne jest ` +
        `${formatQty(selectedPalletItem.quantity)} ` +
        `${selectedLine.unitOfMeasureSymbol}.`,
      )
      return
    }

    const confirmed = window.confirm(
      `Potwierdzić pobranie?\n\n` +
      `Produkt: ${selectedLine.productCode}\n` +
      `Paleta: ${pallet.code}\n` +
      `Partia: ${selectedPalletItem.batchNumber ?? 'Bez partii'}\n` +
      `Ilość: ${formatQty(amount)} ${selectedLine.unitOfMeasureSymbol}`,
    )

    if (!confirmed) return

    // Klucz opisuje to samo pobranie, więc przy ponowieniu używam tego samego RequestId.
    const key = [
      orderId,
      selectedLine.id,
      selectedPalletItem.id,
      amount.toFixed(3),
    ].join(':')

    const requestId = pendingRequest.current?.key === key
      ? pendingRequest.current.requestId
      : crypto.randomUUID()

    pendingRequest.current = { key, requestId }

    setWorking(true)
    onBusyChange(true)
    setError(null)
    setSuccess(null)

    try {
      const response = await fetch(
        `/api/warehouse-orders/${orderId}/picks`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            requestId,
            warehouseOrderItemId: selectedLine.id,
            logisticUnitItemId: selectedPalletItem.id,
            quantity: amount,
          }),
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        const message = await readApiError(
          response,
          'Nie udało się potwierdzić pobrania',
        )

        // Odpowiedź 4xx oznacza odrzucenie operacji.
        // Przy błędzie serwera lub sieci zachowujemy RequestId.
        if (response.status < 500) {
          pendingRequest.current = null
        }

        throw new Error(message)
      }

      const saved = await response.json() as Pick

      // Po zapisie czyszczę formularz i przełączam widok na historię pobrań.
      pendingRequest.current = null
      setView('history')
      setSuccess(
        `Zapisano pobranie ${formatQty(saved.quantity)} ` +
        `${selectedLine.unitOfMeasureSymbol} ` +
        `z palety ${saved.logisticUnitCode}.`,
      )

      setQuantity('1')
      setPallet(null)
      setPalletItems([])
      setPalletCode('')
      setPalletItemId(0)

      // Jeśli pozycja jest już w całości pobrana, odznaczam ją.
      if (amount >= remaining) {
        setLineId(0)
      }

      // Odczytujemy aktualną historię i status zamówienia.
      setReload(value => value + 1)
      onChanged()
    } catch (err) {
      setError(getUserFacingErrorMessage(err, 'Błąd podczas potwierdzania kompletacji.'))
    } finally {
      setWorking(false)
      onBusyChange(false)
    }
  }

  return (
    view !== 'data' &&
    <section className="receipt-editor">
      <div className="panel-heading">
        <div>
          <h3>{view === 'pick' ? 'Pobranie towaru' : view === 'history' ? 'Historia pobrań' : 'Postęp kompletacji'}</h3>
        </div>

        <button
          type="button"
          className="button-secondary"
          disabled={historyLoading || working}
          onClick={() => setReload(value => value + 1)}
        >
          Odśwież postęp
        </button>
      </div>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="receipt-success" role="status">
          {success}
        </div>
      )}

      {historyLoading && (
        <p className="receipt-muted">Pobieranie historii...</p>
      )}

      {view === 'progress' && historyReady && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Produkt</th>
                <th>Partia</th>
                <th>Zamówiono</th>
                <th>Pobrano</th>
                <th>Pozostało</th>
              </tr>
            </thead>
            <tbody>
              {linePage.rows.map(line => (
                <tr key={line.id}>
                  <td><strong>{line.productCode}</strong></td>
                  <td>{line.batchNumber ?? 'Dowolna'}</td>
                  <td>
                    {formatQty(line.quantityRequested)}{' '}
                    {line.unitOfMeasureSymbol}
                  </td>
                  <td>
                    {formatQty(pickedQuantity(line.id))}{' '}
                    {line.unitOfMeasureSymbol}
                  </td>
                  <td>
                    <strong>
                      {formatQty(remainingQuantity(line))}
                      {' '}{line.unitOfMeasureSymbol}
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {view === 'progress' && historyReady && (
        <PageNavigation page={linePage.page} pages={linePage.pages} onPage={linePage.setPage} />
      )}

      {view === 'pick' && status === 'Released' && canPick && historyReady && (
        <>
          <div className="receipt-field">
            <label htmlFor="picking-order-line">
              Pozycja zamówienia *
            </label>
            <select
              id="picking-order-line"
              value={lineId}
              disabled={working || searching}
              onChange={event => {
                setLineId(Number(event.target.value))
                setPalletItemId(0)
                setError(null)
              }}
            >
              <option value={0}>Wybierz produkt</option>
              {items.map(line => (
                <option
                  key={line.id}
                  value={line.id}
                  disabled={remainingQuantity(line) <= 0}
                >
                  {line.productCode} — {line.productName}
                  {' '}({line.batchNumber ?? 'dowolna partia'})
                  {' '}— pozostało {formatQty(remainingQuantity(line))}
                  {' '}{line.unitOfMeasureSymbol}
                </option>
              ))}
            </select>
          </div>

          <form
            className="receipt-filters"
            onSubmit={event => void searchPallet(event)}
          >
            <div className="receipt-field receipt-filter-search">
              <label htmlFor="picking-pallet-code">
                Numer palety LE *
              </label>
              <input
                id="picking-pallet-code"
                value={palletCode}
                maxLength={50}
                placeholder="Zeskanuj lub wpisz pełny numer LE"
                disabled={working || searching}
                onChange={event => {
                  setPalletCode(event.target.value)
                  setPallet(null)
                  setPalletItems([])
                  setPalletItemId(0)
                }}
              />
            </div>

            <button
              type="submit"
              className="button-secondary"
              disabled={searching || working || lineId === 0}
            >
              {searching ? 'Wyszukiwanie...' : 'Znajdź paletę'}
            </button>
          </form>

          {pallet && (
            <>
              <div className="receipt-summary-grid">
                <div className="receipt-summary-card">
                  <span>Paleta LE</span>
                  <strong>{pallet.code}</strong>
                </div>
                <div className="receipt-summary-card">
                  <span>Status</span>
                  <strong>Odłożona</strong>
                </div>
                <div className="receipt-summary-card">
                  <span>Lokalizacja</span>
                  <strong>{pallet.storageLocationCode ?? '—'}</strong>
                </div>
              </div>

              {matchingPalletItems.length === 0 ? (
                <div className="receipt-empty-items">
                  Na tej palecie nie ma towaru pasującego do wybranej pozycji.
                </div>
              ) : (
                <form onSubmit={event => void confirmPick(event)}>
                  <div className="receipt-fields-grid">
                    <div className="receipt-field">
                      <label htmlFor="picking-pallet-item">
                        Pozycja na palecie *
                      </label>
                      <select
                        id="picking-pallet-item"
                        value={palletItemId}
                        disabled={working}
                        onChange={event =>
                          setPalletItemId(Number(event.target.value))}
                      >
                        <option value={0}>Wybierz pozycję</option>
                        {matchingPalletItems.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.productCode}
                            {' '}— {item.batchNumber ?? 'Bez partii'}
                            {' '}— dostępne {formatQty(item.quantity)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="receipt-field">
                      <label htmlFor="picking-quantity">
                        Ilość pobrana *
                      </label>
                      <input
                        id="picking-quantity"
                        value={quantity}
                        inputMode="decimal"
                        required
                        disabled={working}
                        placeholder="np. 5 lub 1,250"
                        onChange={event =>
                          setQuantity(event.target.value)}
                      />
                    </div>
                  </div>

                  <p className="receipt-hint">
                    Pozostało do pobrania: {formatQty(remaining)}
                    {selectedLine
                      ? ` ${selectedLine.unitOfMeasureSymbol}`
                      : ''}.
                  </p>

                  <div className="receipt-actions">
                    <button
                      type="submit"
                      className="button-primary"
                      disabled={
                        working ||
                        !selectedPalletItem ||
                        remaining <= 0
                      }
                    >
                      {working
                        ? 'Zapisywanie pobrania...'
                        : 'Potwierdź pobranie'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </>
      )}

      {view === 'pick' && status === 'Released' && !canPick && (
        <p className="receipt-hint">
          Nie masz uprawnień do potwierdzania pobrań.
        </p>
      )}

      {view === 'progress' && status === 'Completed' && (
        <div className="receipt-completed">
          <strong>Zamówienie skompletowane.</strong>
        </div>
      )}

      {view === 'history' && <>
      <div className="receipt-items-header">
        <p>Liczba pobrań: {picks.length}</p>
      </div>

      {historyReady && picks.length === 0 && (
        <div className="receipt-empty-items">
          Brak pobrań.
        </div>
      )}

      {historyReady && picks.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Paleta LE</th>
                <th>Lokalizacja</th>
                <th>Produkt</th>
                <th>Partia</th>
                <th>Ilość</th>
              </tr>
            </thead>
            <tbody>
              {historyPage.rows.map(pick => (
                <tr key={pick.id}>
                  <td>{formatDate(pick.pickedAtUtc)}</td>
                  <td><strong>{pick.logisticUnitCode}</strong></td>
                  <td>{pick.sourceLocationCode}</td>
                  <td>{pick.productCode}</td>
                  <td>{pick.batchNumber ?? '—'}</td>
                  <td>
                    {formatQty(pick.quantity)}{' '}
                    {items.find(item =>
                      item.id === pick.warehouseOrderItemId,
                    )?.unitOfMeasureSymbol}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {historyReady && (
        <PageNavigation page={historyPage.page} pages={historyPage.pages} onPage={historyPage.setPage} />
      )}
      </>}
    </section>
  )
}
