import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import { colors } from '../theme/colors'

type Props = {
  message?: string
  onRetry?: () => void
  onLogout?: () => void
}

export default function SessionLoadingScreen({
  message,
  onRetry,
  onLogout,
}: Props) {
  return (
    <View style={styles.screen}>
      <View style={styles.logo}>
        <Text style={styles.logoText}>
          WMS
        </Text>
      </View>

      <Text style={styles.title}>
        Warehouse Mobile
      </Text>

      <View style={styles.card}>
        {message ? (
          <>
            <Text style={styles.errorTitle}>
              Nie udało się zakończyć operacji
            </Text>

            <Text style={styles.description}>
              {message}
            </Text>

            {onRetry && (
              <Pressable
                accessibilityRole="button"
                onPress={onRetry}
                style={styles.button}
              >
                <Text style={styles.buttonText}>
                  Spróbuj ponownie
                </Text>
              </Pressable>
            )}

            {onLogout && (
              <Pressable
                accessibilityRole="button"
                onPress={onLogout}
                style={styles.logoutButton}
              >
                <Text style={styles.logoutText}>
                  Wyloguj się
                </Text>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <ActivityIndicator
              size="large"
              color={colors.primary}
            />

            <Text style={styles.description}>
              Sprawdzanie sesji...
            </Text>
          </>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  logo: {
    width: 80,
    height: 80,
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
    marginBottom: 28,
  },

  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 18,
    padding: 24,
    gap: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    elevation: 3,
  },

  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.danger,
    textAlign: 'center',
  },

  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },

  button: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 15,
  },

  logoutButton: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  logoutText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 15,
  },
})
