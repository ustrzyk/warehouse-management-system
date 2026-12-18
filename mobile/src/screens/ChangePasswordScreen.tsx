import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import { changePassword } from '../api/authApi'
import { ApiError } from '../api/apiError'

import {
  getPasswordRequirements,
  validatePasswordChange,
} from '../utils/passwordValidation'

import type {
  AuthSession,
  ChangePasswordRequest,
} from '../types/auth'

import { styles } from '../styles/ChangePasswordScreen.styles'
import { colors } from '../theme/colors'

// Przez required wiem, czy zmianę hasła wymusza serwer (wtedy blokuję anulowanie).
type Props = {
  session: AuthSession
  required: boolean
  onPasswordChanged: () => Promise<void>
  onSessionInvalid: () => Promise<void>
  onCancel: () => void
  onLogout: () => void
}

// Obsługuję tu zmianę hasła – dobrowolną z konta albo wymuszoną po zalogowaniu.
export default function ChangePasswordScreen({
  session,
  required,
  onPasswordChanged,
  onSessionInvalid,
  onCancel,
  onLogout,
}: Props) {
  const [currentPassword, setCurrentPassword] =
    useState('')

  const [newPassword, setNewPassword] =
    useState('')

  const [confirmPassword, setConfirmPassword] =
    useState('')

  const [showPasswords, setShowPasswords] =
    useState(false)

  const [isLoading, setIsLoading] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  // Trzymam kontroler bieżącego żądania, żeby nie wysłać zmiany hasła dwa razy.
  const requestRef =
    useRef<AbortController | null>(null)

  // Przy odmontowaniu ekranu przerywam trwające żądanie.
  useEffect(() => {
    return () => {
      requestRef.current?.abort()
    }
  }, [])

  // Przycisk wstecz anuluje zmianę hasła, ale tylko gdy nie jest wymuszona.
  useEffect(() => {
    if (required) {
      return
    }

    const subscription =
      BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (!isLoading) {
            onCancel()
          }

          return true
        },
      )

    return () => {
      subscription.remove()
    }
  }, [required, isLoading, onCancel])

  // Na bieżąco sprawdzam, które wymagania spełnia nowe hasło.
  const requirements =
    getPasswordRequirements(newPassword)

  // Czyszczę wszystkie pola haseł i ukrywam ich treść.
  function clearPasswords() {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setShowPasswords(false)
  }

  // Waliduję formularz lokalnie, a potem wysyłam zmianę hasła na serwer.
  async function handleChangePassword() {
    if (requestRef.current) {
      return
    }

    setErrorMessage('')

    const request: ChangePasswordRequest = {
      currentPassword,
      newPassword,
      confirmPassword,
    }

    const validationError =
      validatePasswordChange(request)

    if (validationError) {
      setErrorMessage(validationError)
      return
    }

    const controller = new AbortController()

    requestRef.current = controller

    setIsLoading(true)

    try {
      await changePassword(
        session.accessToken,
        request,
        controller.signal,
      )

      if (controller.signal.aborted) {
        return
      }

      clearPasswords()

      await onPasswordChanged()
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      // Przy 401 kończę sesję, a dla pozostałych błędów dobieram komunikat.
      if (error instanceof ApiError) {
        if (error.status === 401) {
          clearPasswords()

          await onSessionInvalid()
          return
        }

        if (error.status === 400) {
          setErrorMessage(
            'Nie udało się zmienić hasła. ' +
            'Sprawdź aktualne hasło oraz wymagania ' +
            'dotyczące nowego hasła.',
          )
        // Przy problemach z siecią nie wiem, czy hasło się zmieniło, więc ostrzegam.
        } else if (
          error.kind === 'network' ||
          error.kind === 'timeout' ||
          error.kind === 'invalid-response'
        ) {
          setErrorMessage(
            'Nie udało się potwierdzić wyniku operacji. ' +
            'Hasło mogło zostać zmienione. ' +
            'Wyloguj się i spróbuj zalogować ' +
            'ponownie z nowym hasłem.',
          )
        } else {
          setErrorMessage(
            'Serwer nie mógł potwierdzić zmiany hasła. ' +
            'Sprawdź stan sesji przed ponowieniem operacji.',
          )
        }
      } else {
        setErrorMessage(
          'Wystąpił nieoczekiwany błąd.',
        )
      }

      setCurrentPassword('')
      setShowPasswords(false)
    } finally {
      // Zwalniam blokadę tylko wtedy, gdy to wciąż moje żądanie.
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
          Zmiana hasła
        </Text>

        <Text style={styles.subtitle}>
          Warehouse Mobile
        </Text>

        <View style={styles.card}>
          {required ? (
            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>
                Wymagana zmiana hasła
              </Text>

              <Text style={styles.description}>
                Przed rozpoczęciem pracy ustaw
                nowe hasło do swojego konta.
              </Text>
            </View>
          ) : (
            <Text style={styles.description}>
              Wprowadź aktualne i nowe hasło.
              Po zmianie konieczne będzie
              ponowne logowanie.
            </Text>
          )}

          <Text style={styles.account}>
            {session.user.email}
          </Text>

          <Text style={styles.label}>
            Aktualne hasło
          </Text>

          <TextInput
            style={styles.input}
            accessibilityLabel="Aktualne hasło"
            placeholder="Aktualne hasło"
            placeholderTextColor={
              colors.textSecondary
            }
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry={!showPasswords}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            maxLength={128}
            editable={!isLoading}
          />

          <Text style={styles.label}>
            Nowe hasło
          </Text>

          <TextInput
            style={styles.input}
            accessibilityLabel="Nowe hasło"
            placeholder="Nowe hasło"
            placeholderTextColor={
              colors.textSecondary
            }
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry={!showPasswords}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            maxLength={128}
            editable={!isLoading}
          />

          <View style={styles.requirements}>
            {requirements.map(requirement => (
              <View
                key={requirement.id}
                style={styles.requirementRow}
              >
                <Text
                  style={[
                    styles.requirementIcon,
                    requirement.satisfied &&
                      styles.requirementSuccess,
                  ]}
                >
                  {requirement.satisfied
                    ? '✓'
                    : '○'}
                </Text>

                <Text
                  style={[
                    styles.requirementText,
                    requirement.satisfied &&
                      styles.requirementSuccess,
                  ]}
                >
                  {requirement.label}
                </Text>
              </View>
            ))}
          </View>

          <Text style={styles.label}>
            Powtórz nowe hasło
          </Text>

          <TextInput
            style={styles.input}
            accessibilityLabel="Powtórz nowe hasło"
            placeholder="Powtórz nowe hasło"
            placeholderTextColor={
              colors.textSecondary
            }
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPasswords}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            maxLength={128}
            editable={!isLoading}
          />

          <Pressable
            accessibilityRole="button"
            disabled={isLoading}
            onPress={() => {
              setShowPasswords(
                previous => !previous,
              )
            }}
            style={styles.toggleButton}
          >
            <Text style={styles.toggleText}>
              {showPasswords
                ? 'Ukryj hasła'
                : 'Pokaż hasła'}
            </Text>
          </Pressable>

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
            onPress={handleChangePassword}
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
                Zmień hasło
              </Text>
            )}
          </Pressable>

          {!required && (
            <Pressable
              accessibilityRole="button"
              disabled={isLoading}
              onPress={onCancel}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                Anuluj
              </Text>
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={isLoading}
            onPress={onLogout}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Wyloguj się
            </Text>
          </Pressable>
        </View>

        <Text style={styles.version}>
          Warehouse Management System • 0.1.0
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
