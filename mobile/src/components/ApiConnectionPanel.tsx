import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import {
  checkApiConnection,
  type ConnectionResult,
} from '../api/connectionApi'

import { ApiError } from '../api/apiError'
import { apiConfig } from '../config/apiConfig'
import { colors } from '../theme/colors'

type ConnectionState =
  | 'idle'
  | 'loading'
  | 'success'
  | 'error'

export default function ApiConnectionPanel() {
  const [state, setState] =
    useState<ConnectionState>('idle')

  const [result, setResult] =
    useState<ConnectionResult | null>(null)

  const [errorMessage, setErrorMessage] =
    useState('')

  const requestRef =
    useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      requestRef.current?.abort()
    }
  }, [])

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

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },

  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },

  address: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  button: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },

  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  buttonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },

  result: {
    gap: 5,
  },

  success: {
    color: colors.success,
    fontSize: 15,
    fontWeight: '700',
  },

  error: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '700',
  },

  info: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
})
