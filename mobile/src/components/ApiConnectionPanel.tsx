import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from 'react-native'

import {
  checkApiConnection,
  type ConnectionResult,
} from '../api/connectionApi'

import { ApiError } from '../api/apiError'
import { apiConfig } from '../config/apiConfig'

import { styles } from '../styles/ApiConnectionPanel.styles'
import { colors } from '../theme/colors'

// Etapy sprawdzania połączenia, od których zależy, co pokazuję w panelu.
type ConnectionState =
  | 'idle'
  | 'loading'
  | 'success'
  | 'error'

// Panel do ręcznego sprawdzenia, czy aplikacja dogaduje się z backendem.
export default function ApiConnectionPanel() {
  const [state, setState] =
    useState<ConnectionState>('idle')

  const [result, setResult] =
    useState<ConnectionResult | null>(null)

  const [errorMessage, setErrorMessage] =
    useState('')

  // Trzymam bieżące żądanie, żeby móc je przerwać i nie odpalać drugiego.
  const requestRef =
    useRef<AbortController | null>(null)

  // Przy odmontowaniu panelu anuluję żądanie, które jeszcze trwa.
  useEffect(() => {
    return () => {
      requestRef.current?.abort()
    }
  }, [])

  // Pytam serwer o stan i pokazuję wynik albo czytelny komunikat błędu.
  async function handleCheckConnection() {
    if (requestRef.current) {
      return
    }

    const controller = new AbortController()

    requestRef.current = controller

    setState('loading')
    setResult(null)
    setErrorMessage('')

    try {
      const connection = await checkApiConnection(
        controller.signal,
      )

      // Po anulowaniu nie ruszam już stanu komponentu.
      if (controller.signal.aborted) {
        return
      }

      setResult(connection)
      setState('success')
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Wystąpił nieoczekiwany błąd.',
      )

      setState('error')
    } finally {
      // Zwalniam blokadę tylko wtedy, gdy to wciąż moje żądanie.
      if (requestRef.current === controller) {
        requestRef.current = null
      }
    }
  }

  const isLoading = state === 'loading'

  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        Połączenie z backendem
      </Text>

      <Text style={styles.address}>
        {apiConfig.baseUrl || 'Brak adresu API'}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{
          disabled: isLoading,
          busy: isLoading,
        }}
        disabled={isLoading}
        onPress={handleCheckConnection}
        style={({ pressed }) => [
          styles.button,
          pressed && styles.buttonPressed,
          isLoading && styles.buttonDisabled,
        ]}
      >
        {isLoading ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.buttonText}>
            Sprawdź połączenie
          </Text>
        )}
      </Pressable>

      {state === 'idle' && (
        <Text style={styles.info}>
          Połączenie nie zostało jeszcze sprawdzone.
        </Text>
      )}

      {state === 'loading' && (
        <Text style={styles.info}>
          Łączenie z serwerem...
        </Text>
      )}

      {state === 'success' && result && (
        <View style={styles.result}>
          <Text style={styles.success}>
            Połączono z API
          </Text>

          <Text style={styles.info}>
            Serwer: {result.title}
          </Text>

          <Text style={styles.info}>
            Wersja: {result.version}
          </Text>

          <Text style={styles.info}>
            Czas odpowiedzi: {result.durationMs} ms
          </Text>

          <Text style={styles.info}>
            Połączenie HTTPS działa prawidłowo.
          </Text>
        </View>
      )}

      {state === 'error' && (
        <View style={styles.result}>
          <Text style={styles.error}>
            Brak połączenia
          </Text>

          <Text style={styles.info}>
            {errorMessage}
          </Text>
        </View>
      )}
    </View>
  )
}
