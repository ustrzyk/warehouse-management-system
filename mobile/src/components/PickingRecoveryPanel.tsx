import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  View,
} from 'react-native'

import { ApiError } from '../api/apiError'

import {
  getApiBaseUrl,
} from '../config/apiConfig'

import {
  verifyPendingPicking,
  retryPendingPicking,
} from '../services/durablePickingService'

import type {
  PendingPicking,
} from '../storage/pendingPickingStorage'

import type {
  PickingOperation,
} from '../types/picking'

import { colors } from '../theme/colors'

import { styles }
  from '../styles/PickingRecoveryPanel.styles'

// Opisuję dane przekazywane do widoku kompletacji zamówień.
type Props = {
  token: string
  userId: string
  pending: PendingPicking
  onResolved: (orderId: number) => void
  onSessionInvalid: () => void
}

// Pobieram dane dotyczące kompletacji zamówień.
function getCurrentApiBaseUrl(): string | null {
  try {
    return getApiBaseUrl()
  } catch (error) {
    if (error instanceof Error) {
      return null
    }

    throw error
  }
}

// Obsługuję widok kompletacji zamówień.
export default function PickingRecoveryPanel({
  token,
  userId,
  pending,
  onResolved,
  onSessionInvalid,
}: Props) {
  const [busy, setBusy] = useState(false)

  const [message, setMessage] =
    useState('')

  const [errorMessage, setErrorMessage] =
    useState('')

  const controllerRef =
    useRef<AbortController | null>(null)

  const confirmationRef = useRef(false)

  const currentApiBaseUrl =
    getCurrentApiBaseUrl()

  const ownerMatches =
    pending.userId === userId &&
    currentApiBaseUrl !== null &&
    pending.apiBaseUrl === currentApiBaseUrl

  // Synchronizuję stan widoku po zmianie zależności.
  useEffect(() => {
    return () => {
      controllerRef.current?.abort()
      controllerRef.current = null
      confirmationRef.current = false
    }
  }, [])

  // Obsługuję proces kompletacji zamówień.
  async function execute(
    mode: 'verify' | 'retry',
  ) {
    if (
      !ownerMatches ||
      controllerRef.current
    ) {
      return
    }

    const controller =
      new AbortController()

    controllerRef.current = controller

    setBusy(true)
    setMessage('')
    setErrorMessage('')

    try {
      let result: PickingOperation | null

      if (mode === 'verify') {
        result = await verifyPendingPicking(
          token,
          userId,
          pending,
          controller.signal,
        )
      } else {
        result = await retryPendingPicking(
          token,
          userId,
          pending,
          controller.signal,
        )
      }

      if (controller.signal.aborted) {
        return
      }

      if (result === null) {
        setMessage(
          'Nie znaleziono operacji w aktualnej ' +
            'historii. Nie oznacza to jeszcze, ' +
            'że poprzednie żądanie nie zostanie zapisane. ' +
            'Możesz ponowić identyczne żądanie ' +
            'bez ponownego pobierania towaru.',
        )

        return
      }

      onResolved(pending.orderId)
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      if (
        error instanceof ApiError &&
        (
          error.status === 401 ||
          (
            error.status === 403 &&
            error.code ===
              'PASSWORD_CHANGE_REQUIRED'
          )
        )
      ) {
        onSessionInvalid()
        return
      }

      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Nie udało się odzyskać operacji.',
      )
    } finally {
      if (
        controllerRef.current === controller
      ) {
        controllerRef.current = null
        setBusy(false)
      }
    }
  }

  // Obsługuję proces kompletacji zamówień.
  function confirmRetry() {
    if (
      busy ||
      !ownerMatches ||
      controllerRef.current ||
      confirmationRef.current
    ) {
      return
    }

    confirmationRef.current = true

    Alert.alert(
      'Odzyskanie pobrania',
      'Ponowienie może zapisać pierwotne pobranie, ' +
        'jeżeli wcześniej nie zostało wykonane. ' +
        'Potwierdź wyłącznie wtedy, gdy towar ' +
        'został już fizycznie pobrany. ' +
        'Nie pobieraj go ponownie.',
      [
        {
          text: 'Anuluj',
          style: 'cancel',
          onPress: () => {
            confirmationRef.current = false
          },
        },
        {
          text: 'Ponów żądanie',
          onPress: () => {
            confirmationRef.current = false
            void execute('retry')
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: () => {
          confirmationRef.current = false
        },
      },
    )
  }

  return (
    <View style={styles.card}>
      <Text style={styles.warningIcon}>
        !
      </Text>

      <Text style={styles.title}>
        Oczekująca operacja kompletacji
      </Text>

      {!ownerMatches ? (
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            Zapisana operacja należy do innego
            użytkownika, innego serwera albo
            bieżący adres API jest nieprawidłowy.
            Zaloguj się na właściwe konto
            i skonfiguruj właściwy adres API.
          </Text>

          <Text style={styles.warningText}>
            Do czasu rozstrzygnięcia operacji
            nowe pobrania są niedostępne
            na tym urządzeniu.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              Poprzednie pobranie nie zostało
              ostatecznie rozstrzygnięte.
              Nie pobieraj ponownie towaru.
            </Text>
          </View>

          <Text style={styles.label}>
            ID zamówienia
          </Text>

          <Text style={styles.value}>
            {pending.orderId}
          </Text>

          <Text style={styles.label}>
            ID pozycji zamówienia
          </Text>

          <Text style={styles.value}>
            {pending.request.warehouseOrderItemId}
          </Text>

          <Text style={styles.label}>
            ID pozycji palety
          </Text>

          <Text style={styles.value}>
            {pending.request.logisticUnitItemId}
          </Text>

          <Text style={styles.label}>
            Ilość
          </Text>

          <Text style={styles.quantity}>
            {pending.request.quantity}
          </Text>

          <Text style={styles.label}>
            RequestId
          </Text>

          <Text selectable style={styles.requestId}>
            {pending.request.requestId}
          </Text>

          <Text style={styles.label}>
            Data utworzenia
          </Text>

          <Text style={styles.value}>
            {new Date(
              pending.createdAtUtc,
            ).toLocaleString('pl-PL')}
          </Text>

          {busy && (
            <ActivityIndicator
              color={colors.primary}
              size="large"
            />
          )}

          {!!message && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                {message}
              </Text>
            </View>
          )}

          {!!errorMessage && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>
                {errorMessage}
              </Text>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => {
              void execute('verify')
            }}
            style={[
              styles.button,
              busy && styles.disabled,
            ]}
          >
            <Text style={styles.buttonText}>
              Sprawdź historię pobrań
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={confirmRetry}
            style={[
              styles.secondaryButton,
              busy && styles.disabled,
            ]}
          >
            <Text style={styles.secondaryText}>
              Ponów tę samą operację
            </Text>
          </Pressable>

          <Text style={styles.description}>
            Jeśli serwer trwale odrzuca operację,
            zgłoś jej identyfikator administratorowi.
            Nie usuwaj danych aplikacji.
          </Text>
        </>
      )}
    </View>
  )
}
