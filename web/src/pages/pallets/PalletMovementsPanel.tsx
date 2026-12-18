import { getUserFacingErrorMessage } from '../shared/goodsReceiptsApi'
import { useEffect, useState, type FormEvent } from 'react'
import { formatDate } from '../shared/utcDate'
import './PalletMovementsPanel.css'

type PalletSummary = {
  id: number
  code: string
  status: string
  storageLocationId: number | null
  storageLocationCode: string | null
}

type StorageLocation = {
  id: number
  warehouseId: number
  warehouseCode: string
  warehouseZoneId: number
  warehouseZoneCode: string
  code: string
  description: string | null
  isActive: boolean
}

// Zapis pojedynczego przesunięcia palety między lokalizacjami.
type PalletMovement = {
  id: number
  logisticUnitId: number
  logisticUnitCode: string
  fromStorageLocationId: number
  fromLocationCode: string
  toStorageLocationId: number
  toLocationCode: string
  movedAtUtc: string
  note: string | null
}

type PagedResult<T> = {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

type ApiProblem = { detail?: string }

type Props = {
  view: 'move' | 'history'
  token: string
  pallet: PalletSummary
  canMove: boolean
  onUnauthorized: () => void
  onMoved: () => void
  onBusyChange: (busy: boolean) => void
}

const PAGE_SIZE = 5
// Tyle lokalizacji pobieram naraz do listy wyboru; resztę znajdzie wyszukiwarka.
const LOOKUP_SIZE = 100

// Zamieniam odpowiedź z błędem na czytelny komunikat (403/404 albo detail z API).
async function apiError(
  response: Response,
  fallback: string
): Promise<string> {
  if (response.status === 403) {
    return 'Nie masz uprawnień do tej operacji.'
  }
  if (response.status === 404) {
    return 'Nie znaleziono wskazanego elementu.'
  }
  const problem = (await response.json().catch(() => null)) as
    | ApiProblem
    | null
  return problem?.detail || `${fallback} (HTTP ${response.status}).`
}

// Panel przesunięć palety: formularz zmiany lokalizacji oraz historia ruchów.
export default function PalletMovementsPanel({
  view,
  token,
  pallet,
  canMove,
  onUnauthorized,
  onMoved,
  onBusyChange,
}: Props) {
  const [warehouseId, setWarehouseId] = useState<number | null>(null)
  const [warehouseLoading, setWarehouseLoading] = useState(false)
  const [locationInput, setLocationInput] = useState('')
  const [locationSearch, setLocationSearch] = useState('')
  const [locations, setLocations] = useState<StorageLocation[]>([])
  const [locationsTotal, setLocationsTotal] = useState(0)
  const [locationsLoading, setLocationsLoading] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [targetId, setTargetId] = useState(0)
  const [note, setNote] = useState('')
  const [moving, setMoving] = useState(false)
  const [moveError, setMoveError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Stan historii ruchów z własną paginacją.
  const [history, setHistory] = useState<PagedResult<PalletMovement> | null>(null)
  const [historyPage, setHistoryPage] = useState(1)
  const [historyReload, setHistoryReload] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)

  // Przesuwać mogę tylko odłożoną paletę, która ma lokalizację, i tylko z uprawnieniem.
  const canMoveNow =
    canMove &&
    pallet.status === 'Stored' &&
    pallet.storageLocationId !== null

  // Ustalamy magazyn aktualnej lokalizacji, aby nie proponować
  // przenoszenia palety do innego magazynu.
  useEffect(() => {
    const controller = new AbortController()

    async function loadSourceLocation() {
      setWarehouseId(null)
      setLocationError(null)
      setTargetId(0)

      if (!canMoveNow || pallet.storageLocationId === null) {
        setWarehouseLoading(false)
        return
      }

      setWarehouseLoading(true)
      try {
        const response = await fetch(
          `/api/storage-locations/${pallet.storageLocationId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          }
        )
        if (controller.signal.aborted) return
        if (response.status === 401) {
          onUnauthorized()
          return
        }
        if (!response.ok) {
          throw new Error(
            await apiError(response, 'Nie udało się pobrać lokalizacji palety')
          )
        }

        const source = (await response.json()) as StorageLocation
        if (!controller.signal.aborted) {
          setWarehouseId(source.warehouseId)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setLocationError(
            getUserFacingErrorMessage(err, 'Błąd lokalizacji źródłowej.')
          )
        }
      } finally {
        if (!controller.signal.aborted) setWarehouseLoading(false)
      }
    }

    void loadSourceLocation()
    return () => controller.abort()
  }, [
    token,
    canMoveNow,
    pallet.storageLocationId,
    onUnauthorized,
  ])

  // Pobieramy tylko aktywne miejsca z tego samego magazynu.
  // Przy większej liczbie lokalizacji dostępne jest wyszukiwanie w API.
  useEffect(() => {
    const controller = new AbortController()

    async function loadLocations() {
      setLocations([])
      setLocationsTotal(0)
      setTargetId(0)
      setLocationError(null)

      if (!canMoveNow || warehouseId === null) {
        setLocationsLoading(false)
        return
      }

      setLocationsLoading(true)
      const params = new URLSearchParams({
        WarehouseId: String(warehouseId),
        IsActive: 'true',
        Page: '1',
        PageSize: String(LOOKUP_SIZE),
      })
      if (locationSearch) params.set('Search', locationSearch)

      try {
        const response = await fetch(
          `/api/storage-locations?${params.toString()}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          }
        )
        if (controller.signal.aborted) return
        if (response.status === 401) {
          onUnauthorized()
          return
        }
        if (!response.ok) {
          throw new Error(
            await apiError(response, 'Nie udało się pobrać lokalizacji')
          )
        }

        const result = (await response.json()) as PagedResult<StorageLocation>
        if (controller.signal.aborted) return
        // Usuwam z listy bieżącą lokalizację palety, bo przeniesienie w to samo miejsce nie ma sensu.
        setLocations(result.items.filter(location =>
          location.id !== pallet.storageLocationId
        ))
        setLocationsTotal(result.totalCount)
      } catch (err) {
        if (!controller.signal.aborted) {
          setLocationError(
            getUserFacingErrorMessage(err, 'Błąd listy lokalizacji.')
          )
        }
      } finally {
        if (!controller.signal.aborted) setLocationsLoading(false)
      }
    }

    void loadLocations()
    return () => controller.abort()
  }, [
    token,
    canMoveNow,
    warehouseId,
    locationSearch,
    pallet.storageLocationId,
    onUnauthorized,
  ])

  // Historia ruchów dostępna do odczytu niezależnie od statusu palety.
  useEffect(() => {
    const controller = new AbortController()

    async function loadHistory() {
      setHistoryLoading(true)
      setHistoryError(null)
      const params = new URLSearchParams({
        Page: String(historyPage),
        PageSize: String(PAGE_SIZE),
      })

      try {
        const response = await fetch(
          `/api/logistic-units/${pallet.id}/movements?${params.toString()}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          }
        )
        if (controller.signal.aborted) return
        if (response.status === 401) {
          onUnauthorized()
          return
        }
        if (!response.ok) {
          throw new Error(
            await apiError(response, 'Nie udało się pobrać historii ruchów')
          )
        }
        const result = (await response.json()) as PagedResult<PalletMovement>
        if (controller.signal.aborted) return
        setHistory(result)
        const lastPage = Math.max(1, Math.ceil(result.totalCount / PAGE_SIZE))
        if (historyPage > lastPage) setHistoryPage(lastPage)
      } catch (err) {
        if (!controller.signal.aborted) {
          setHistoryError(
            getUserFacingErrorMessage(err, 'Błąd historii palety.')
          )
        }
      } finally {
        if (!controller.signal.aborted) setHistoryLoading(false)
      }
    }

    void loadHistory()
    return () => controller.abort()
  }, [token, pallet.id, historyPage, historyReload, onUnauthorized])

  // Sprawdzam wybór i notatkę, pytam o potwierdzenie i wysyłam przesunięcie palety.
  async function movePallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canMoveNow || moving) return

    const destination = locations.find(location => location.id === targetId)
    if (!destination) {
      setMoveError('Wybierz nową lokalizację docelową.')
      return
    }
    if (note.length > 250) {
      setMoveError('Notatka może mieć maksymalnie 250 znaków.')
      return
    }

    const destinationLabel =
      `${destination.warehouseCode} / ${destination.warehouseZoneCode} / ${destination.code}`

    if (!window.confirm(
      `Przenieść paletę ${pallet.code} z ${pallet.storageLocationCode ?? '—'} do ${destinationLabel}?`
    )) return

    setMoving(true)
    onBusyChange(true)
    setMoveError(null)
    setSuccess(null)
    try {
      const response = await fetch(`/api/logistic-units/${pallet.id}/move`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          toStorageLocationId: destination.id,
          note: note.trim() || null,
        }),
      })
      if (response.status === 401) {
        onUnauthorized()
        return
      }
      if (!response.ok) {
        throw new Error(
          await apiError(response, 'Nie udało się przesunąć palety')
        )
      }

      // Po udanym przesunięciu czyszczę formularz i odświeżam historię od pierwszej strony.
      setSuccess(`Paleta ${pallet.code} została przeniesiona do ${destination.code}.`)
      setNote('')
      setTargetId(0)
      setHistoryPage(1)
      setHistoryReload(value => value + 1)
      onMoved()
    } catch (err) {
      setMoveError(
        getUserFacingErrorMessage(err, 'Wystąpił błąd przesunięcia.')
      )
    } finally {
      setMoving(false)
      onBusyChange(false)
    }
  }

  const totalHistory = history?.totalCount ?? 0
  const historyPages = Math.max(1, Math.ceil(totalHistory / PAGE_SIZE))

  return (
    <section className="pallet-movements">
      <div className="pallet-movements-heading">
        <div>
          <h3>{view === 'move' ? 'Przesunięcie palety' : 'Historia przesunięć'}</h3>
        </div>
        {view === 'history' && <button
          type="button"
          className="button-secondary"
          onClick={() => setHistoryReload(value => value + 1)}
          disabled={historyLoading}
        >
          Odśwież historię
        </button>}
      </div>

      {view === 'move' && canMoveNow && (
        <form className="pallet-move-form" onSubmit={event => void movePallet(event)}>
          <p className="pallet-move-hint">
            Lokalizacja docelowa musi być aktywna i w tym samym magazynie.
          </p>
          <div className="pallet-move-current">
            Aktualna lokalizacja: <strong>{pallet.storageLocationCode ?? '—'}</strong>
          </div>

          <div className="pallet-move-search">
            <label htmlFor="move-location-search">Szukaj lokalizacji docelowej</label>
            <div className="pallet-move-search-row">
              <input
                id="move-location-search"
                value={locationInput}
                onChange={event => setLocationInput(event.target.value)}
                placeholder="Kod lub opis, np. A-01-02"
                maxLength={100}
                disabled={moving || warehouseLoading}
              />
              <button
                type="button"
                className="button-secondary"
                onClick={() => setLocationSearch(locationInput.trim())}
                disabled={moving || warehouseLoading}
              >
                Szukaj
              </button>
            </div>
          </div>

          {locationError && (
            <div className="error-message" role="alert">{locationError}</div>
          )}

          <div className="pallet-move-fields">
            <div className="pallet-move-field">
              <label htmlFor="move-location">Nowa lokalizacja *</label>
              <select
                id="move-location"
                value={targetId}
                onChange={event => setTargetId(Number(event.target.value))}
                disabled={moving || warehouseLoading || locationsLoading || warehouseId === null}
                required
              >
                <option value={0}>
                  {warehouseLoading || locationsLoading
                    ? 'Pobieranie lokalizacji...'
                    : 'Wybierz lokalizację'}
                </option>
                {locations.map(location => (
                  <option key={location.id} value={location.id}>
                    {location.warehouseCode} / {location.warehouseZoneCode} / {location.code}
                    {location.description ? ` — ${location.description}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="pallet-move-field">
              <label htmlFor="move-note">Notatka (opcjonalnie)</label>
              <input
                id="move-note"
                value={note}
                onChange={event => setNote(event.target.value)}
                placeholder="np. Przesunięcie do innego regału"
                maxLength={250}
                disabled={moving}
              />
            </div>
          </div>

          {locationsTotal > LOOKUP_SIZE && (
            <p className="pallet-move-hint">
              Wyświetlamy 100 z {locationsTotal} lokalizacji.
              Wyszukaj kod, aby znaleźć pozostałe.
            </p>
          )}

          {moveError && <div className="error-message" role="alert">{moveError}</div>}
          {success && <div className="pallet-success" role="status">{success}</div>}

          <button
            type="submit"
            className="button-primary"
            disabled={moving || targetId === 0 || locationsLoading || warehouseLoading}
          >
            {moving ? 'Przesuwanie...' : 'Przenieś paletę'}
          </button>
        </form>
      )}

      {view === 'move' && !canMoveNow && (
        <p className="pallet-move-hint">
          {pallet.status === 'Stored' && !canMove
            ? 'Nie masz uprawnień do przesuwania palet.'
            : 'Najpierw odłóż paletę w magazynie.'}
        </p>
      )}

      {view === 'history' && <div className="pallet-movement-history">
        <div className="results-info" aria-live="polite">
          {historyLoading
            ? 'Pobieranie historii...'
            : historyError
              ? 'Nie udało się pobrać historii.'
              : `Zarejestrowane przesunięcia: ${totalHistory}`}
        </div>
        {historyError && <div className="error-message" role="alert">{historyError}</div>}

        {!historyLoading && !historyError && totalHistory === 0 && (
          <div className="pallet-empty-items">
            Brak przesunięć.
          </div>
        )}

        {!historyLoading && !historyError && history && history.items.length > 0 && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Z lokalizacji</th>
                  <th>Do lokalizacji</th>
                  <th>Notatka</th>
                </tr>
              </thead>
              <tbody>
                {history.items.map(movement => (
                  <tr key={movement.id}>
                    <td>{formatDate(movement.movedAtUtc)}</td>
                    <td>{movement.fromLocationCode}</td>
                    <td><strong>{movement.toLocationCode}</strong></td>
                    <td>{movement.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!historyLoading && !historyError && totalHistory > 0 && (
          <div className="pagination">
            <span>Strona {historyPage} z {historyPages}</span>
            <div className="pagination-actions">
              <button
                type="button"
                className="button-secondary"
                onClick={() => setHistoryPage(value => Math.max(1, value - 1))}
                disabled={historyPage <= 1}
              >
                Poprzednia
              </button>
              <button
                type="button"
                className="button-secondary"
                onClick={() => setHistoryPage(value => Math.min(historyPages, value + 1))}
                disabled={historyPage >= historyPages}
              >
                Następna
              </button>
            </div>
          </div>
        )}
      </div>}
    </section>
  )
}
