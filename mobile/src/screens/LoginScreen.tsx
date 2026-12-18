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
  Text,
  TextInput,
  View,
} from 'react-native'

import { login } from '../api/authApi'
import { ApiError } from '../api/apiError'

import ApiConnectionPanel
  from '../components/ApiConnectionPanel'

import type {
  AuthSession,
} from '../types/auth'

import { styles } from '../styles/LoginScreen.styles'
import { colors } from '../theme/colors'

type Props = {
  onLogin: (session: AuthSession) => Promise<void>
  notice?: string
  initialEmail?: string
}

// Logowanie e-mailem i hasłem; notice pokazuję np. po wygaśnięciu sesji.
export default function LoginScreen({
  onLogin,
  notice,
  initialEmail = '',
}: Props) {
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] =
    useState(false)

  const [noticeMessage, setNoticeMessage] =
    useState(notice ?? '')

  const [isLoading, setIsLoading] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const [showDiagnostics, setShowDiagnostics] =
    useState(false)

  // Pamiętam trwające żądanie logowania, żeby zablokować podwójne wysłanie.
  const requestRef =
    useRef<AbortController | null>(null)

  // Przerywam logowanie, jeśli użytkownik opuści ekran.
  useEffect(() => {
    return () => {
      requestRef.current?.abort()
    }
  }, [])

  // Hasło dostaję w parametrze, bo przy Enter biorę je prosto z pola, nie ze stanu.
  async function handleLogin(
    passwordValue: string,
  ) {
    if (requestRef.current) {
      return
    }

    setErrorMessage('')
    setNoticeMessage('')

    // Sprawdzam podstawową poprawność e-maila i hasła przed wysłaniem.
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

    if (!passwordValue) {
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
          password: passwordValue,
        },
        controller.signal,
      )

      if (controller.signal.aborted) {
        return
      }

      // Po udanym logowaniu czyszczę hasło i przekazuję sesję wyżej.
      setPassword('')
      setShowPassword(false)

      await onLogin(session)
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      // Dobieram komunikat do statusu błędu, nie zdradzając szczegółów przy 401.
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

          {!!noticeMessage && (
            <View style={styles.noticeBox}>
              <Text
                accessibilityLiveRegion="polite"
                style={styles.noticeText}
              >
                {noticeMessage}
              </Text>
            </View>
          )}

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
              onSubmitEditing={event => {
                void handleLogin(
                  event.nativeEvent.text,
                )
              }}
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
            onPress={() => {
              void handleLogin(password)
            }}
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
