import { getUserFacingErrorMessage } from '../shared/goodsReceiptsApi'

import { useEffect, useRef, useState } from 'react'
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router'
import {
  isUserRole,
  readUserApiError,
  roleLabel,
  USER_ROLES,
  type UserAccount,
  type UserRole,
} from './usersApi'
import UserSecurityPanel from './UserSecurityPanel'
import ScreenTabs from '../shared/ScreenTabs'
import { useScreenView } from '../shared/useScreenView'
import '../receipts/GoodsReceiptsPage.css'

type Props = {
  mode: 'view' | 'edit'
  token: string
  currentUserId: string
  onUnauthorized: () => void
}

// Szczegóły konta (tryb view) i zarządzanie rolą, statusem i hasłem (tryb edit).
export default function UserDetailsPage({
  mode,
  token,
  currentUserId,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const navigate = useNavigate()
  const route = useLocation()
  // Zakładkę w trybie edycji trzymam w URL, domyślnie zmiana roli.
  const [view] = useScreenView('role')

  // Sprawdzam, czy w adresie jest niepusty identyfikator, zanim cokolwiek pobiorę.
  const validId =
    typeof id === 'string' && id.trim().length > 0

  const userPath = validId
    ? `/users/${encodeURIComponent(id)}`
    : '/users'

  // Komunikat o sukcesie przekazuję przez state nawigacji po zapisie.
  const notice = (
    route.state as { notice?: string } | null
  )?.notice

  const [account, setAccount] = useState<UserAccount | null>(null)
  const [selectedRole, setSelectedRole] =
    useState<UserRole | ''>('')

  const [loading, setLoading] = useState(true)
  // Osobno śledzę zapis roli/statusu i operacje w panelu bezpieczeństwa.
  const [working, setWorking] = useState(false)
  const [securityWorking, setSecurityWorking] =
    useState(false)
  const [uncertainAction, setUncertainAction] = useState(false)

  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const mutationInProgress = useRef(false)

  // Pobieram konto przy wejściu, zmianie trybu i po kliknięciu „Odśwież”.
  useEffect(() => {
    if (!validId) return

    const controller = new AbortController()

    async function loadAccount() {
      setLoading(true)
      setLoadError(null)
      setAccount(null)

      try {
        const response = await fetch(
          `/api/users/${encodeURIComponent(id!)}`,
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
            await readUserApiError(
              response,
              'Nie udało się pobrać konta',
            ),
          )
        }

        const result =
          await response.json() as UserAccount

        if (controller.signal.aborted) return

        setAccount(result)

        // W selekcie ustawiam pierwszą rozpoznaną rolę konta.
        setSelectedRole(
          result.roles.find(isUserRole) ?? '',
        )

        setUncertainAction(false)
      } catch (err) {
        if (controller.signal.aborted) return

        setLoadError(
          getUserFacingErrorMessage(err, 'Błąd pobierania konta.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadAccount()

    return () => controller.abort()
  }, [
    id,
    validId,
    mode,
    token,
    reload,
    onUnauthorized,
  ])

  // Własnego konta nie pozwalam edytować, żeby admin sam się nie zablokował.
  const isOwnAccount =
    account !== null && account.id === currentUserId

  // Wspólny zapis zmiany roli lub statusu: potwierdzenie, PUT i powrót do szczegółów.
  async function updateAccount(
    action: 'role' | 'active',
    body: object,
    confirmation: string,
    successMessage: string,
  ) {
    // Tu pilnuję, żeby nie ruszać własnego konta ani nie nakładać dwóch operacji.
    if (
      !account ||
      isOwnAccount ||
      mode !== 'edit' ||
      loading ||
      working ||
      securityWorking ||
      uncertainAction ||
      mutationInProgress.current
    ) {
      return
    }

    if (!window.confirm(confirmation)) return

    mutationInProgress.current = true
    setWorking(true)
    setActionError(null)

    try {
      const response = await fetch(
        `/api/users/${encodeURIComponent(account.id)}/${action}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        // Po błędzie serwera nie wiem, czy zmiana weszła - blokuję kolejne akcje.
        if (response.status >= 500) {
          setUncertainAction(true)
        }

        throw new Error(
          await readUserApiError(
            response,
            'Nie udało się zapisać zmiany',
          ),
        )
      }

      const updated =
        await response.json() as UserAccount

      // Upewniam się, że serwer odesłał dane tego samego konta.
      if (updated.id !== account.id) {
        setUncertainAction(true)

        throw new Error(
          'Serwer zwrócił niezgodne dane. ' +
          'Sprawdź aktualny stan użytkownika.',
        )
      }

      navigate(userPath, {
        replace: true,
        state: { notice: successMessage },
      })
    } catch (err) {
      // Zerwane połączenie albo zły JSON - zmiana mogła zostać zapisana.
      if (
        err instanceof TypeError ||
        err instanceof SyntaxError
      ) {
        setUncertainAction(true)

        setActionError(
          'Nie można jednoznacznie ustalić wyniku operacji. ' +
          'Zmiana mogła zostać zapisana. ' +
          'Sprawdź aktualny stan konta.',
        )
      } else {
        setActionError(
          getUserFacingErrorMessage(err, 'Błąd zmiany konta.'),
        )
      }
    } finally {
      mutationInProgress.current = false
      setWorking(false)
    }
  }

  // Zapisuję nową rolę, chyba że użytkownik ma już dokładnie tę jedną rolę.
  function saveRole() {
    if (!account || !selectedRole) return

    if (
      account.roles.length === 1 &&
      account.roles[0] === selectedRole
    ) {
      return
    }

    void updateAccount(
      'role',
      { role: selectedRole },
      `Zmienić rolę ${account.email} na ${roleLabel(selectedRole)}?`,
      'Rola użytkownika została zmieniona.',
    )
  }

  // Przełączam konto między aktywnym a nieaktywnym z odpowiednim potwierdzeniem.
  function changeStatus() {
    if (!account) return

    const newStatus = !account.isActive

    void updateAccount(
      'active',
      { isActive: newStatus },
      newStatus
        ? `Aktywować konto ${account.email}?`
        : `Dezaktywować konto ${account.email}? ` +
          'Użytkownik utraci dostęp do systemu.',
      newStatus
        ? 'Konto zostało aktywowane.'
        : 'Konto zostało dezaktywowane.',
    )
  }

  // Przy błędnym identyfikatorze pokazuję tylko komunikat i powrót do listy.
  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator użytkownika</h2>

        <Link className="button-secondary" to="/users">
          Wróć do listy
        </Link>
      </section>
    )
  }

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>
              {mode === 'view' ? 'Szczegóły użytkownika'
                : account?.id === id ? `Konto: ${account.email}` : 'Zarządzanie kontem'}
            </h2>
          </div>

          <div className="receipts-heading-actions">
            <Link
              className="button-secondary"
              to={mode === 'edit' ? userPath : '/users'}
            >
              Wróć
            </Link>

            {mode === 'view' && account && !isOwnAccount && (
              <>
                <Link
                  className="button-primary"
                  to={`${userPath}/edit`}
                >
                  Zarządzaj kontem
                </Link>

                <Link
                  className="button-secondary"
                  to={`${userPath}/edit?view=password`}
                >
                  Resetuj hasło
                </Link>
              </>
            )}

            <button
              type="button"
              className="button-secondary"
              disabled={loading || working || securityWorking}
              onClick={() => {
                setActionError(null)
                setReload(value => value + 1)
              }}
            >
              Odśwież
            </button>
          </div>
        </div>

        {notice && mode === 'view' && (
          <div className="receipt-success" role="status">
            {notice}
          </div>
        )}

        {loadError && (
          <div className="error-message" role="alert">
            {loadError}
          </div>
        )}

        {actionError && (
          <div className="error-message" role="alert">
            {actionError}
          </div>
        )}

        {loading && <p>Pobieranie danych konta...</p>}

        {!loading && !loadError && account && (
          <>
            {mode === 'view' && (
            <div className="receipt-summary-grid">
              <div className="receipt-summary-card">
                <span>Imię i nazwisko</span>
                <strong>{account.fullName}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>E-mail</span>
                <strong>{account.email}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Rola</span>
                <strong>
                  {account.roles.length > 0
                    ? account.roles.map(roleLabel).join(', ')
                    : 'Brak roli'}
                </strong>
              </div>

              <div className="receipt-summary-card">
                <span>Status konta</span>
                <strong>
                  {account.isActive
                    ? 'Aktywne'
                    : 'Nieaktywne'}
                </strong>
              </div>

              <div className="receipt-summary-card">
                <span>Status hasła</span>

                <strong>
                  {account.mustChangePassword
                    ? 'Wymagana zmiana'
                    : 'Brak obowiązku zmiany'}
                </strong>
              </div>

              <div className="receipt-summary-card">
                <span>Identyfikator użytkownika</span>
                <strong>{account.id}</strong>
              </div>
            </div>
            )}

            {isOwnAccount && (
              <p className="receipt-hint">
                To Twoje konto — nie możesz zmienić własnej roli
                ani go dezaktywować.
              </p>
            )}

            {mode === 'edit' && !isOwnAccount && (
              <>
                <ScreenTabs active={view} disabled={working || securityWorking} tabs={[
                  { id: 'role', label: 'Rola' },
                  { id: 'status', label: 'Status konta' },
                  { id: 'password', label: 'Resetowanie hasła' },
                  { id: 'sessions', label: 'Blokada i sesje' },
                ]} />
                {view === 'role' && (
                <div className="receipt-editor">
                  <h3>Zmiana roli</h3>

                  <p className="receipt-hint">
                    Po zmianie roli użytkownik będzie musiał
                    zalogować się ponownie.
                  </p>

                  <div className="receipt-fields-grid">
                    <div className="receipt-field">
                      <label htmlFor="edit-user-role">
                        Nowa rola
                      </label>

                      <select
                        id="edit-user-role"
                        value={selectedRole}
                        disabled={
                          working ||
                          securityWorking ||
                          uncertainAction
                        }
                        onChange={event =>
                          setSelectedRole(
                            event.target.value as UserRole,
                          )}
                      >
                        <option value="">
                          Wybierz rolę
                        </option>

                        {USER_ROLES.map(role => (
                          <option
                            key={role.value}
                            value={role.value}
                          >
                            {role.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="receipt-actions">
                    <button
                      type="button"
                      className="button-primary"
                      disabled={
                        working ||
                        securityWorking ||
                        uncertainAction ||
                        !selectedRole ||
                        (
                          account.roles.length === 1 &&
                          account.roles[0] === selectedRole
                        )
                      }
                      onClick={saveRole}
                    >
                      {working
                        ? 'Zapisywanie...'
                        : 'Zapisz rolę'}
                    </button>
                  </div>
                </div>
                )}

                {view === 'status' && (
                <div className="receipt-editor">
                  <h3>Status konta</h3>

                  <p className="receipt-hint">
                    Dezaktywowane konto nie może się logować.
                    Nie można dezaktywować głównego ani ostatniego
                    aktywnego administratora.
                  </p>

                  <div className="receipt-actions">
                    <button
                      type="button"
                      className={
                        account.isActive
                          ? 'button-secondary'
                          : 'button-primary'
                      }
                      disabled={
                        working ||
                        securityWorking ||
                        uncertainAction
                      }
                      onClick={changeStatus}
                    >
                      {working
                        ? 'Zapisywanie...'
                        : account.isActive
                          ? 'Dezaktywuj konto'
                          : 'Aktywuj konto'}
                    </button>
                  </div>
                </div>
                )}

                {(view === 'password' || view === 'sessions') && <UserSecurityPanel
                  key={account.id}
                  view={view}
                  account={account}
                  token={token}
                  disabled={
                    loading ||
                    working ||
                    uncertainAction
                  }
                  onUnauthorized={onUnauthorized}
                  onBusyChange={setSecurityWorking}
                  onUncertain={() => {
                    setUncertainAction(true)
                  }}
                  onSuccess={message => {
                    navigate(userPath, {
                      replace: true,
                      state: {
                        notice: message,
                      },
                    })
                  }}
                />}

                {uncertainAction && (
                  <div className="error-message" role="alert">
                    Nie wiadomo, czy ostatnia zmiana została zapisana.
                    Kliknij „Odśwież”, aby sprawdzić dane konta.
                  </div>
                )}
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}
