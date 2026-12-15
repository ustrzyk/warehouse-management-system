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

import { changePassword } from '../api/authApi'
import { ApiError } from '../api/apiError'

import {
  getPasswordRequirements,
  validatePasswordChange,
} from '../utils/passwordValidation'

import { colors } from '../theme/colors'

import type {
  AuthSession,
  ChangePasswordRequest,
} from '../types/auth'

type Props = {
  session: AuthSession
  required: boolean
  onPasswordChanged: () => Promise<void>
  onSessionInvalid: () => Promise<void>
  onCancel: () => void
  onLogout: () => void
}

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

  const requestRef =
    useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      requestRef.current?.abort()
    }
  }, [])

  const requirements =
    getPasswordRequirements(newPassword)

  function clearPasswords() {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setShowPasswords(false)
  }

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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 64,
  },

  logo: {
    width: 76,
    height: 76,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  logoText: {
    color: colors.white,
    fontSize: 24,
    fontWeight: '800',
  },

  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },

  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 6,
    marginBottom: 24,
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

  warningBox: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#fffbeb',
    marginBottom: 16,
  },

  warningTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.warning,
    marginBottom: 8,
  },

  description: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },

  account: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginVertical: 16,
  },

  label: {
    fontSize: 14,
    color: colors.text,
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
    marginBottom: 16,
  },

  requirements: {
    gap: 7,
    marginBottom: 20,
  },

  requirementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  requirementIcon: {
    color: colors.textSecondary,
    fontSize: 15,
    width: 18,
  },

  requirementText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },

  requirementSuccess: {
    color: colors.success,
  },

  toggleButton: {
    alignSelf: 'flex-end',
    paddingVertical: 8,
    marginBottom: 12,
  },

  toggleText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },

  errorBox: {
    backgroundColor: '#fef2f2',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },

  errorText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.danger,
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
    fontSize: 15,
    fontWeight: '700',
  },

  secondaryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },

  version: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 24,
    textAlign: 'center',
  },
})
