import { getUserFacingErrorMessage } from '../shared/goodsReceiptsApi'
import {
  useRef,
  useState,
  type FormEvent,
} from 'react'

import {
  readUserApiError,
  type UserAccount,
} from './usersApi'
import {
  generateTemporaryPassword,
} from './passwordGenerator'

import './UserSecurityPanel.css'

// Akcje bezpieczeństwa odpowiadają końcówkom /api/users/{id}/...
type SecurityAction =
  | 'reset-password'
  | 'unlock'
  | 'revoke-sessions'

type Props = {
  view: 'password' | 'sessions'
  account: UserAccount
  token: string
  disabled: boolean
  onUnauthorized: () => void
  onBusyChange: (busy: boolean) => void
  onUncertain: () => void
  onSuccess: (message: string) => void
}

// Panel resetu hasła, odblokowania konta i unieważniania sesji wybranego użytkownika.
export default function UserSecurityPanel({
  view,
  account,
  token,
  disabled,
  onUnauthorized,
  onBusyChange,
  onUncertain,
  onSuccess,
}: Props) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordNotice, setPasswordNotice] =
    useState<string | null>(null)

  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mutationInProgress = useRef(false)

  // Na bieżąco sprawdzam wymagania hasła, żeby pokazać listę z odhaczonymi punktami.
  const requirements = [
    {
      label: 'Od 12 do 128 znaków',
      met: password.length >= 12 &&
        password.length <= 128,
    },
    {
      label: 'Wielka litera',
      met: /[A-Z]/.test(password),
    },
    {
      label: 'Mała litera',
      met: /[a-z]/.test(password),
    },
    {
      label: 'Cyfra',
      met: /[0-9]/.test(password),
    },
    {
      label: 'Znak specjalny',
      met: /[^a-zA-Z0-9]/.test(password),
    },
    {
      label: 'Hasła są identyczne',
      met: password.length > 0 &&
        password === confirmation,
    },
  ]

  const passwordValid = requirements.every(
    item => item.met,
  )

  // Panel blokuję, gdy rodzic coś zapisuje albo sam wykonuję operację.
  const busy = disabled || working

  // Czyszczę wpisane hasła, żeby nie zostały w stanie po operacji.
  function clearPasswords() {
    setPassword('')
    setConfirmation('')
    setShowPassword(false)
    setPasswordNotice(null)
  }

  // Generuję 20-znakowe hasło tymczasowe i od razu wpisuję je w oba pola.
  function generatePassword() {
    if (busy) return

    setError(null)
    setPasswordNotice(null)

    try {
      const generated =
        generateTemporaryPassword(20)

      setPassword(generated)
      setConfirmation(generated)
      setShowPassword(true)

      setPasswordNotice(
        'Wygenerowano nowe hasło tymczasowe.',
      )
    } catch {
      setError(
        'Nie udało się wygenerować hasła.',
      )
    }
  }

  // Kopiuję poprawne hasło do schowka, a przy braku dostępu proszę o ręczne skopiowanie.
  async function copyPassword() {
    if (!passwordValid || busy) return

    setError(null)
    setPasswordNotice(null)

    try {
      await navigator.clipboard.writeText(
        password,
      )

      setPasswordNotice(
        'Hasło skopiowano do schowka. ' +
        'Przekaż je użytkownikowi bezpiecznym kanałem.',
      )
    } catch {
      setError(
        'Nie udało się skopiować hasła. ' +
        'Możesz wyświetlić je i skopiować ręcznie.',
      )
    }
  }

  // Wspólna ścieżka dla akcji bezpieczeństwa: potwierdzenie, POST i obsługa wyniku.
  async function executeAction(
    action: SecurityAction,
    body: object | undefined,
    question: string,
    successMessage: string,
  ) {
    if (
      disabled ||
      working ||
      mutationInProgress.current
    ) {
      return
    }

    if (!window.confirm(question)) {
      return
    }

    mutationInProgress.current = true
    setWorking(true)
    // Informuję rodzica, że panel pracuje, żeby zablokował resztę akcji.
    onBusyChange(true)
    setError(null)

    try {
      const response = await fetch(
        `/api/users/${encodeURIComponent(account.id)}/${action}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            // Content-Type dodaję tylko wtedy, gdy faktycznie wysyłam treść.
            ...(body
              ? { 'Content-Type': 'application/json' }
              : {}),
          },
          body: body
            ? JSON.stringify(body)
            : undefined,
        },
      )

      if (response.status === 401) {
        clearPasswords()
        onUnauthorized()
        return
      }

      // Przy błędzie serwera wynik jest niepewny, więc każę odświeżyć dane konta.
      if (response.status >= 500) {
        clearPasswords()
        onUncertain()

        setError(
          'Nie można jednoznacznie ustalić wyniku operacji. ' +
          'Odśwież dane użytkownika przed ponowną próbą.',
        )

        return
      }

      if (!response.ok) {
        throw new Error(
          await readUserApiError(
            response,
            'Nie udało się wykonać operacji',
          ),
        )
      }

      // Sukces uznaję tylko przy 204 - każda inna odpowiedź jest podejrzana.
      if (response.status !== 204) {
        clearPasswords()
        onUncertain()

        setError(
          'Serwer zwrócił nieoczekiwaną odpowiedź. ' +
          'Sprawdź aktualny stan konta.',
        )

        return
      }

      clearPasswords()
      onSuccess(successMessage)
    } catch (err) {
      // TypeError z fetch to zerwane połączenie - operacja mogła już przejść.
      if (err instanceof TypeError) {
        clearPasswords()
        onUncertain()

        setError(
          'Utracono połączenie z serwerem. ' +
          'Operacja mogła zostać wykonana. ' +
          'Odśwież dane konta.',
        )

        return
      }

      setError(
        getUserFacingErrorMessage(err, 'Wystąpił błąd operacji bezpieczeństwa.'),
      )
    } finally {
      mutationInProgress.current = false
      setWorking(false)
      onBusyChange(false)
    }
  }

  // Reset hasła wysyłam dopiero, gdy hasło spełnia wszystkie wymagania.
  function resetPassword(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!passwordValid || busy) return

    void executeAction(
      'reset-password',
      {
        newPassword: password,
        confirmPassword: confirmation,
      },
      `Ustawić nowe hasło tymczasowe dla ${account.email}? ` +
      'Dotychczasowe sesje zostaną unieważnione.',
      'Hasło tymczasowe zostało ustawione. ' +
      'Użytkownik musi zmienić je po zalogowaniu.',
    )
  }

  // Zdejmuję blokadę po nieudanych próbach logowania.
  function unlockAccount() {
    void executeAction(
      'unlock',
      undefined,
      `Odblokować konto ${account.email}?`,
      'Blokada logowania została usunięta.',
    )
  }

  // Wylogowuję użytkownika ze wszystkich urządzeń.
  function revokeSessions() {
    void executeAction(
      'revoke-sessions',
      undefined,
      `Unieważnić wszystkie sesje ${account.email}?`,
      'Dotychczasowe sesje zostały unieważnione.',
    )
  }

  return (
    <div className="receipt-editor user-security-panel">
      <h3>Bezpieczeństwo konta</h3>

      <div className="user-security-status">
        <span>Status hasła</span>

        <strong className={
          account.mustChangePassword
            ? 'user-security-warning'
            : ''
        }>
          {account.mustChangePassword
            ? 'Wymagana zmiana hasła'
            : 'Brak obowiązku zmiany'}
        </strong>
      </div>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {view === 'password' && <form
        className="user-security-section"
        onSubmit={resetPassword}
      >
        <p className="receipt-hint">
          Reset hasła zakończy wszystkie sesje użytkownika.
          Przy następnym logowaniu użytkownik musi ustawić własne hasło.
        </p>

        <div className="receipt-actions">
          <button
            type="button"
            className="button-secondary"
            disabled={busy}
            onClick={generatePassword}
          >
            Wygeneruj hasło
          </button>

          <button
            type="button"
            className="button-secondary"
            disabled={busy || !passwordValid}
            onClick={() => void copyPassword()}
          >
            Kopiuj hasło
          </button>
        </div>

        {passwordNotice && (
          <div
            className="receipt-success"
            role="status"
          >
            {passwordNotice}
          </div>
        )}

        <div className="receipt-fields-grid">
          <div className="receipt-field">
            <label htmlFor="user-new-password">
              Hasło tymczasowe
            </label>

            <input
              id="user-new-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              minLength={12}
              maxLength={128}
              required
              disabled={busy}
              onChange={event => {
                setPassword(event.target.value)
                setPasswordNotice(null)
              }}
            />
          </div>

          <div className="receipt-field">
            <label htmlFor="user-confirm-password">
              Potwierdź hasło
            </label>

            <input
              id="user-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmation}
              maxLength={128}
              required
              disabled={busy}
              onChange={event => {
                setConfirmation(event.target.value)
                setPasswordNotice(null)
              }}
            />
          </div>
        </div>

        <label className="user-security-checkbox">
          <input
            type="checkbox"
            checked={showPassword}
            disabled={busy}
            onChange={event =>
              setShowPassword(event.target.checked)
            }
          />

          Pokaż hasło
        </label>

        <ul className="user-password-requirements">
          {requirements.map(requirement => (
            <li
              key={requirement.label}
              className={
                requirement.met
                  ? 'requirement-met'
                  : 'requirement-pending'
              }
            >
              <span aria-hidden="true">
                {requirement.met ? '✓' : '○'}
              </span>

              {' '}{requirement.label}
            </li>
          ))}
        </ul>

        <div className="receipt-actions">
          <button
            type="submit"
            className="button-primary"
            disabled={busy || !passwordValid}
          >
            {working
              ? 'Resetowanie hasła...'
              : 'Resetuj hasło użytkownika'}
          </button>

          <button
            type="button"
            className="button-secondary"
            disabled={busy}
            onClick={clearPasswords}
          >
            Wyczyść
          </button>
        </div>
      </form>}

      {view === 'sessions' && <>
      <div className="user-security-section">
        <h4>Odblokowanie konta</h4>

        <p className="receipt-hint">
          Zdejmuje blokadę po nieudanych próbach logowania.
        </p>

        <button
          type="button"
          className="button-secondary"
          disabled={busy}
          onClick={unlockAccount}
        >
          Odblokuj konto
        </button>
      </div>

      <div className="user-security-section">
        <h4>Aktywne sesje użytkownika</h4>

        <p className="receipt-hint">
          Użytkownik zostanie wylogowany ze wszystkich urządzeń.
        </p>

        <button
          type="button"
          className="button-secondary"
          disabled={busy}
          onClick={revokeSessions}
        >
          Unieważnij wszystkie sesje
        </button>
      </div>
      </>}
    </div>
  )
}
