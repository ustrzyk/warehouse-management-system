import {
  useRef,
  useState,
  type FormEvent,
} from 'react'

import { readUserApiError } from '../users/usersApi'

import './ChangePasswordPage.css'

type Props = {
  token: string
  fullName: string
  required: boolean
  onUnauthorized: () => void
  onSuccess: () => void
  onCancel: () => void
}

export default function ChangePasswordPage({
  token,
  fullName,
  required,
  onUnauthorized,
  onSuccess,
  onCancel,
}: Props) {
  const [currentPassword, setCurrentPassword] =
    useState('')

  const [newPassword, setNewPassword] =
    useState('')

  const [confirmPassword, setConfirmPassword] =
    useState('')

  const [showPasswords, setShowPasswords] =
    useState(false)

  const [working, setWorking] = useState(false)

  const [error, setError] =
    useState<string | null>(null)

  const [uncertain, setUncertain] =
    useState(false)

  const requestInProgress = useRef(false)

  const requirements = [
    {
      label: 'Od 12 do 128 znaków',
      met:
        newPassword.length >= 12 &&
        newPassword.length <= 128,
    },
    {
      label: 'Wielka litera',
      met: /[A-Z]/.test(newPassword),
    },
    {
      label: 'Mała litera',
      met: /[a-z]/.test(newPassword),
    },
    {
      label: 'Cyfra',
      met: /[0-9]/.test(newPassword),
    },
    {
      label: 'Znak specjalny',
      met: /[^a-zA-Z0-9]/.test(newPassword),
    },
    {
      label: 'Hasła są identyczne',
      met:
        newPassword.length > 0 &&
        newPassword === confirmPassword,
    },
    {
      label: 'Nowe hasło różni się od aktualnego',
      met:
        currentPassword.length > 0 &&
        newPassword.length > 0 &&
        currentPassword !== newPassword,
    },
  ]

  const valid =
    currentPassword.length > 0 &&
    requirements.every(item => item.met)

  function clearPasswords() {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setShowPasswords(false)
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (
      !valid ||
      working ||
      uncertain ||
      requestInProgress.current
    ) {
      return
    }

    requestInProgress.current = true

    setWorking(true)
    setError(null)

    try {
      const response = await fetch(
        '/api/auth/change-password',
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmPassword,
          }),
        },
      )

      if (response.status === 401) {
        clearPasswords()
        onUnauthorized()
        return
      }

      if (response.status >= 500) {
        clearPasswords()
        setUncertain(true)

        setError(
          'Nie można jednoznacznie ustalić wyniku ' +
          'zmiany hasła. Wyloguj się i spróbuj ' +
          'ponownie zalogować.',
        )

        return
      }

      if (!response.ok) {
        throw new Error(
          await readUserApiError(
            response,
            'Nie udało się zmienić hasła',
          ),
        )
      }

      if (response.status !== 204) {
        clearPasswords()
        setUncertain(true)

        setError(
          'Serwer zwrócił nieoczekiwaną odpowiedź. ' +
          'Zaloguj się ponownie.',
        )

        return
      }

      clearPasswords()
      onSuccess()
    } catch (err) {
      if (err instanceof TypeError) {
        clearPasswords()
        setUncertain(true)

        setError(
          'Utracono połączenie z serwerem. ' +
          'Hasło mogło zostać zmienione. ' +
          'Zaloguj się ponownie.',
        )

        return
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Wystąpił błąd zmiany hasła.',
      )
    } finally {
      requestInProgress.current = false
      setWorking(false)
    }
  }

  return (
    <div className="password-change-page">
      <main className="panel password-change-card">

        <div className="login-brand">
          <div className="brand-icon">W</div>

          <span>WAREHOUSE SYSTEM</span>
        </div>

        <h1>Zmiana hasła</h1>

        <p className="subtitle">
          Użytkownik: {fullName}
        </p>

        {required ? (
          <div
            className="password-change-warning"
            role="status"
          >
            <strong>
              Wymagana zmiana hasła
            </strong>

            <p>
              Administrator ustawił hasło tymczasowe.
              Przed rozpoczęciem pracy w systemie
              musisz ustawić własne hasło.
            </p>
          </div>
        ) : (
          <p className="subtitle">
            Zmień swoje aktualne hasło.
            Po zapisaniu zmiany zaloguj się ponownie.
          </p>
        )}

        {error && (
          <div
            className="error-message"
            role="alert"
          >
            {error}
          </div>
        )}

        <form
          className="password-change-form"
          onSubmit={handleSubmit}
        >
          <div className="field">
            <label htmlFor="current-password">
              Aktualne hasło
            </label>

            <input
              id="current-password"
              type={
                showPasswords
                  ? 'text'
                  : 'password'
              }
              autoComplete="current-password"
              value={currentPassword}
              maxLength={128}
              required
              disabled={working || uncertain}
              onChange={event =>
                setCurrentPassword(
                  event.target.value,
                )
              }
            />
          </div>

          <div className="field">
            <label htmlFor="new-password">
              Nowe hasło
            </label>

            <input
              id="new-password"
              type={
                showPasswords
                  ? 'text'
                  : 'password'
              }
              autoComplete="new-password"
              value={newPassword}
              minLength={12}
              maxLength={128}
              required
              disabled={working || uncertain}
              onChange={event =>
                setNewPassword(
                  event.target.value,
                )
              }
            />
          </div>

          <div className="field">
            <label htmlFor="confirm-password">
              Potwierdź nowe hasło
            </label>

            <input
              id="confirm-password"
              type={
                showPasswords
                  ? 'text'
                  : 'password'
              }
              autoComplete="new-password"
              value={confirmPassword}
              maxLength={128}
              required
              disabled={working || uncertain}
              onChange={event =>
                setConfirmPassword(
                  event.target.value,
                )
              }
            />
          </div>

          <label className="password-change-checkbox">
            <input
              type="checkbox"
              checked={showPasswords}
              disabled={working || uncertain}
              onChange={event =>
                setShowPasswords(
                  event.target.checked,
                )
              }
            />

            Pokaż hasła
          </label>

          <ul className="password-change-requirements">
            {requirements.map(item => (
              <li
                key={item.label}
                className={
                  item.met
                    ? 'password-requirement-met'
                    : 'password-requirement-pending'
                }
              >
                <span aria-hidden="true">
                  {item.met ? '✓' : '○'}
                </span>

                {' '}{item.label}
              </li>
            ))}
          </ul>

          <div className="password-change-info">
            Zmiana hasła unieważni wcześniej wydane
            tokeny JWT. Konieczne będzie ponowne
            zalogowanie.
          </div>

          <button
            type="submit"
            className="button-primary"
            disabled={
              !valid ||
              working ||
              uncertain
            }
          >
            {working
              ? 'Zmienianie hasła...'
              : 'Zmień hasło'}
          </button>

          <button
            type="button"
            className="button-secondary"
            disabled={working}
            onClick={
              uncertain
                ? onUnauthorized
                : onCancel
            }
          >
            {required || uncertain
              ? 'Wyloguj'
              : 'Anuluj'}
          </button>
        </form>

        <p className="login-footer">
          Warehouse Management System
          <br />
          Projekt inżynierski
        </p>
      </main>
    </div>
  )
}
