import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'

import { login } from '../api/authApi'
import { ApiError } from '../api/apiError'
import { colors } from '../theme/colors'

import ApiConnectionPanel
  from '../components/ApiConnectionPanel'

import type {
  AuthSession,
} from '../types/auth'

type Props = {
  onLogin: (session: AuthSession) => Promise<void>
}

export default function LoginScreen({
  onLogin,
}: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] =
    useState(false)

  const [isLoading, setIsLoading] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const [showDiagnostics, setShowDiagnostics] =
    useState(false)

  const requestRef =
    useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      requestRef.current?.abort()
    }
  }, [])

  async function handleLogin() {
    if (requestRef.current) {
      return
    }

    setErrorMessage('')

    const normalizedEmail = email.trim()

    if (
      !normalizedEmail ||
      !normalizedEmail.includes('@')
    ) {
      setErrorMessage(
        'Wprowadź prawidłowy adres e-mail.',
      )
      return
    }

    if (!password) {
      setErrorMessage('Wprowadź hasło.')
      return
    }

    const controller = new AbortController()

    requestRef.current = controller

    setIsLoading(true)

    try {
      const session = await login(
        {
          email: normalizedEmail,
          password,
        },
        controller.signal,
      )

      if (controller.signal.aborted) {
        return
      }

      setPassword('')
      setShowPassword(false)

      await onLogin(session)
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      if (error instanceof ApiError) {
        if (error.status === 401) {
          setErrorMessage(
            'Logowanie nie powiodło się. ' +
            'Sprawdź dane lub skontaktuj się ' +
            'z administratorem.',
          )
        } else if (error.status === 400) {
          setErrorMessage(
            'Sprawdź wprowadzone dane logowania.',
          )
        } else if (error.kind === 'http') {
          setErrorMessage(
            'Serwer nie mógł wykonać logowania.',
          )
        } else {
          setErrorMessage(error.message)
        }
      } else if (error instanceof Error) {
        setErrorMessage(error.message)
      } else {
        setErrorMessage(
          'Wystąpił nieoczekiwany błąd.',
        )
      }

      setPassword('')
      setShowPassword(false)
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
      }

      if (!controller.signal.aborted) {
        setIsLoading(false)
      }
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={
        Platform.OS === 'ios'
          ? 'padding'
          : undefined
      }
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logo}>
          <Text style={styles.logoText}>
            WMS
          </Text>
        </View>

        <Text style={styles.title}>
          Warehouse Mobile
        </Text>

        <Text style={styles.subtitle}>
          System zarządzania magazynem
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Zaloguj się
          </Text>

          <Text style={styles.description}>
            Wprowadź dane swojego konta.
          </Text>

          <Text style={styles.label}>
            Adres e-mail
          </Text>

          <TextInput
            style={styles.input}
            accessibilityLabel="Adres e-mail"
            placeholder="Adres e-mail"
            placeholderTextColor={
              colors.textSecondary
            }
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            maxLength={256}
            editable={!isLoading}
          />

          <Text style={styles.label}>
            Hasło
          </Text>

          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              accessibilityLabel="Hasło"
              placeholder="Wprowadź hasło"
              placeholderTextColor={
                colors.textSecondary
              }
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              maxLength={128}
              editable={!isLoading}
              returnKeyType="go"
              onSubmitEditing={handleLogin}
            />

            <Pressable
              accessibilityRole="button"
              disabled={isLoading}
              onPress={() => {
                setShowPassword(
                  previous => !previous,
                )
              }}
              style={styles.passwordToggle}
            >
              <Text style={styles.toggleText}>
                {showPassword
                  ? 'Ukryj'
                  : 'Pokaż'}
              </Text>
            </Pressable>
          </View>

          {!!errorMessage && (
            <View style={styles.errorBox}>
              <Text
                accessibilityLiveRegion="polite"
                style={styles.errorText}
              >
                {errorMessage}
              </Text>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: isLoading,
              busy: isLoading,
            }}
            disabled={isLoading}
            onPress={handleLogin}
            style={({ pressed }) => [
              styles.button,
              pressed && styles.buttonPressed,
              isLoading && styles.buttonDisabled,
            ]}
          >
            {isLoading ? (
              <ActivityIndicator
                color={colors.white}
              />
            ) : (
              <Text style={styles.buttonText}>
                Zaloguj się
              </Text>
            )}
          </Pressable>

          <Text style={styles.securityText}>
            Połączenie szyfrowane HTTPS
          </Text>
        </View>

        {__DEV__ && (
          <View style={styles.diagnostics}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setShowDiagnostics(
                  previous => !previous,
                )
              }}
            >
              <Text style={styles.diagnosticsLink}>
                {showDiagnostics
                  ? 'Ukryj diagnostykę'
                  : 'Diagnostyka połączenia'}
              </Text>
            </Pressable>

            {showDiagnostics && (
              <ApiConnectionPanel />
            )}
          </View>
        )}

        <Text style={styles.version}>
          Warehouse Management System • 0.1.0
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 64,
  },

  logo: {
    width: 88,
    height: 88,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },

  logoText: {
    color: colors.white,
    fontSize: 26,
    fontWeight: '800',
  },

  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },

  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 28,
  },

  card: {
    width: '100%',
    maxWidth: 420,
    padding: 24,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
  },

  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },

  description: {
    marginTop: 6,
    marginBottom: 24,
    color: colors.textSecondary,
    fontSize: 14,
  },

  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },

  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    fontSize: 15,
    marginBottom: 18,
  },

  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    marginBottom: 20,
  },

  passwordInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 15,
  },

  passwordToggle: {
    paddingHorizontal: 12,
    paddingVertical: 14,
  },

  toggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },

  button: {
    minHeight: 50,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  buttonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },

  securityText: {
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 12,
    marginTop: 16,
  },

  errorBox: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    marginBottom: 16,
  },

  errorText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.danger,
  },

  diagnostics: {
    width: '100%',
    maxWidth: 420,
    gap: 16,
    marginTop: 24,
  },

  diagnosticsLink: {
    color: colors.primary,
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 13,
  },

  version: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 24,
  },
})
