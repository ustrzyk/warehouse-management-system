import { getUserFacingErrorMessage } from '../shared/goodsReceiptsApi'

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { PagedResult } from '../shared/goodsReceiptsApi'
import {
  readUserApiError,
  roleLabel,
  type UserAccount,
} from './usersApi'
import '../receipts/GoodsReceiptsPage.css'

// Opisuję dane przekazywane do widoku użytkowników.
type Props = {
  token: string
  currentUserId: string
  onUnauthorized: () => void
}

const PAGE_SIZE = 8

// Obsługuję użytkownika.
export default function UsersPage({
  token,
  currentUserId,
  onUnauthorized,
}: Props) {
  const [data, setData] =
    useState<PagedResult<UserAccount> | null>(null)

  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Pobieram dane użytkowników i bezpieczeństwa i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram użytkownika.
    async function loadUsers() {
      setLoading(true)
      setError(null)
      setData(null)

      try {
        const response = await fetch(
          `/api/users?page=${page}&pageSize=${PAGE_SIZE}`,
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
              'Nie udało się pobrać użytkowników',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<UserAccount>

        if (controller.signal.aborted) return

        const lastPage = Math.max(
          1,
          Math.ceil(result.totalCount / PAGE_SIZE),
        )

        if (page > lastPage) {
          setPage(lastPage)
          return
        }

        setData(result)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Wystąpił błąd pobierania użytkowników.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadUsers()
    return () => controller.abort()
  }, [token, page, reload, onUnauthorized])

  const totalCount = data?.totalCount ?? 0
  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  )

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Użytkownicy systemu</h2>
          </div>

          <div className="receipts-heading-actions">
            <Link
              className="button-primary"
              to="/users/new"
            >
              + Dodaj użytkownika
            </Link>

            <button
              type="button"
              className="button-secondary"
              disabled={loading}
              onClick={() =>
                setReload(value => value + 1)}
            >
              Odśwież
            </button>
          </div>
        </div>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        <div className="results-info" aria-live="polite">
          {loading
            ? 'Pobieranie kont...'
            : error
              ? 'Nie udało się pobrać listy.'
              : `Znaleziono: ${totalCount}`}
        </div>

        {!loading && !error && data?.items.length === 0 && (
          <div className="empty-state">
            <strong>Brak użytkowników</strong>
            <p>Nie znaleziono żadnego konta.</p>
          </div>
        )}

        {!loading && !error && data &&
          data.items.length > 0 && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Użytkownik</th>
                  <th>E-mail</th>
                  <th>Rola</th>
                  <th>Status</th>
                  <th>Status hasła</th>
                  <th>Akcje</th>
                </tr>
              </thead>

              <tbody>
                {data.items.map(account => (
                  <tr key={account.id}>
                    <td>
                      <strong>{account.fullName}</strong>

                      {account.id === currentUserId && (
                        <span> (Twoje konto)</span>
                      )}
                    </td>

                    <td>{account.email}</td>

                    <td>
                      {account.roles.length > 0
                        ? account.roles
                            .map(roleLabel)
                            .join(', ')
                        : 'Brak przypisanej roli'}
                    </td>

                    <td>
                      <span className={
                        account.isActive
                          ? 'receipt-status receipt-status-received'
                          : 'receipt-status receipt-status-draft'
                      }>
                        {account.isActive
                          ? 'Aktywne'
                          : 'Nieaktywne'}
                      </span>
                    </td>

                    <td>
                      <span className={
                        account.mustChangePassword
                          ? 'receipt-status receipt-status-draft'
                          : 'receipt-status receipt-status-received'
                      }>
                        {account.mustChangePassword
                          ? 'Wymagana zmiana'
                          : 'Brak obowiązku'}
                      </span>
                    </td>

                    <td>
                      <div className="receipt-actions">
                        <Link
                          className="button-secondary receipt-small-button"
                          to={`/users/${encodeURIComponent(account.id)}`}
                        >
                          Szczegóły
                        </Link>

                        {account.id !== currentUserId && (
                          <Link
                            className="button-secondary receipt-small-button"
                            to={`/users/${encodeURIComponent(account.id)}/edit?view=password`}
                          >
                            Resetuj hasło
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && totalCount > 0 && (
          <div className="pagination">
            <span>
              Strona {page} z {totalPages}
            </span>

            <div className="pagination-actions">
              <button
                type="button"
                className="button-secondary"
                disabled={loading || page <= 1}
                onClick={() =>
                  setPage(current =>
                    Math.max(1, current - 1))}
              >
                Poprzednia
              </button>

              <button
                type="button"
                className="button-secondary"
                disabled={loading || page >= totalPages}
                onClick={() =>
                  setPage(current =>
                    Math.min(totalPages, current + 1))}
              >
                Następna
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
