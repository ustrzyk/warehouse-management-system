import { getUserFacingErrorMessage } from '../shared/goodsReceiptsApi'

import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  readUserApiError,
  USER_ROLES,
  type UserAccount,
  type UserRole,
} from './usersApi'
import '../receipts/GoodsReceiptsPage.css'

type Props = {
  token: string
  onUnauthorized: () => void
}

// Formularz zakładania nowego konta przez administratora.
export default function UserCreatePage({
  token,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<UserRole>('WarehouseWorker')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [saving, setSaving] = useState(false)
  // Po niepewnym wyniku zapisu blokuję formularz, żeby nie założyć konta dwa razy.
  const [uncertainSave, setUncertainSave] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Ref chroni przed podwójnym wysłaniem, zanim React zdąży przerenderować stan.
  const mutationInProgress = useRef(false)

  // Waliduję dane, wysyłam POST /api/users i po sukcesie przechodzę do szczegółów konta.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      saving ||
      uncertainSave ||
      mutationInProgress.current
    ) {
      return
    }

    const normalizedEmail = email.trim()
    const normalizedName = fullName.trim()

    // Sprawdzam podstawowe pola i hasło jeszcze przed wysłaniem do API.
    if (
      !normalizedEmail ||
      normalizedName.length < 2 ||
      normalizedName.length > 150
    ) {
      setError('Sprawdź e-mail i imię oraz nazwisko.')
      return
    }

    if (password.length < 12) {
      setError('Hasło musi mieć co najmniej 12 znaków.')
      return
    }

    if (password !== confirmPassword) {
      setError('Podane hasła nie są identyczne.')
      return
    }

    // Konto Administratora tworzę dopiero po dodatkowym potwierdzeniu.
    if (
      role === 'Administrator' &&
      !window.confirm(
        'Utworzyć konto z pełnymi uprawnieniami Administratora?',
      )
    ) {
      return
    }

    mutationInProgress.current = true
    setSaving(true)
    setError(null)

    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: normalizedEmail,
          fullName: normalizedName,
          password,
          role,
        }),
      })

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        // Przy błędzie 5xx nie wiem, czy konto powstało, więc blokuję ponowny zapis.
        if (response.status >= 500) {
          setUncertainSave(true)
        }

        throw new Error(
          await readUserApiError(
            response,
            'Nie udało się utworzyć użytkownika',
          ),
        )
      }

      const created = await response.json() as UserAccount

      if (!created.id) {
        setUncertainSave(true)
        throw new Error(
          'Konto mogło zostać utworzone, ale serwer ' +
          'nie zwrócił identyfikatora. Sprawdź listę.',
        )
      }

      // Czyszczę hasła z pamięci formularza i przechodzę do nowego konta z komunikatem.
      setPassword('')
      setConfirmPassword('')

      navigate(`/users/${encodeURIComponent(created.id)}`, {
        replace: true,
        state: {
          notice:
            `Utworzono konto użytkownika ${created.fullName}.`,
        },
      })
    } catch (err) {
      // Błąd sieci lub nieczytelna odpowiedź oznacza, że zapis mógł się udać.
      if (
        err instanceof TypeError ||
        err instanceof SyntaxError
      ) {
        setUncertainSave(true)
        setError(
          'Nie można potwierdzić wyniku zapisu. ' +
          'Konto mogło zostać utworzone. ' +
          'Sprawdź listę użytkowników przed ponowieniem.',
        )
      } else {
        setError(
          getUserFacingErrorMessage(err, 'Błąd tworzenia użytkownika.'),
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Nowy użytkownik</h2>
          </div>

          <Link className="button-secondary" to="/users">
            Wróć do listy
          </Link>
        </div>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {uncertainSave && (
          <div className="error-message" role="alert">
            Ponowny zapis jest zablokowany.
            Sprawdź, czy konto już istnieje.
          </div>
        )}

        <form
          className="receipt-editor"
          onSubmit={event => void handleSubmit(event)}
        >
          <div className="receipt-fields-grid">
            <div className="receipt-field">
              <label htmlFor="user-name">
                Imię i nazwisko *
              </label>

              <input
                id="user-name"
                required
                minLength={2}
                maxLength={150}
                autoComplete="name"
                value={fullName}
                disabled={saving || uncertainSave}
                onChange={event =>
                  setFullName(event.target.value)}
              />
            </div>

            <div className="receipt-field">
              <label htmlFor="user-email">
                Adres e-mail *
              </label>

              <input
                id="user-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                disabled={saving || uncertainSave}
                onChange={event =>
                  setEmail(event.target.value)}
              />
            </div>

            <div className="receipt-field receipt-field-full">
              <label htmlFor="user-role">
                Rola systemowa *
              </label>

              <select
                id="user-role"
                required
                value={role}
                disabled={saving || uncertainSave}
                onChange={event =>
                  setRole(event.target.value as UserRole)}
              >
                {USER_ROLES.map(item => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="receipt-field">
              <label htmlFor="user-password">
                Hasło *
              </label>

              <input
                id="user-password"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={password}
                disabled={saving || uncertainSave}
                onChange={event =>
                  setPassword(event.target.value)}
              />
            </div>

            <div className="receipt-field">
              <label htmlFor="user-confirm-password">
                Potwierdź hasło *
              </label>

              <input
                id="user-confirm-password"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={confirmPassword}
                disabled={saving || uncertainSave}
                onChange={event =>
                  setConfirmPassword(event.target.value)}
              />
            </div>
          </div>

          <p className="receipt-hint">
            Hasło musi mieć co najmniej 12 znaków, w tym wielką
            i małą literę, cyfrę oraz znak specjalny.
          </p>

          <div className="receipt-actions">
            <button
              type="submit"
              className="button-primary"
              disabled={saving || uncertainSave}
            >
              {saving
                ? 'Tworzenie konta...'
                : 'Utwórz użytkownika'}
            </button>

            <Link
              className="button-secondary"
              to="/users"
            >
              Anuluj
            </Link>
          </div>
        </form>
      </section>
    </div>
  )
}
