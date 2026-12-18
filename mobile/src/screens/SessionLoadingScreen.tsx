import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from 'react-native'

import { styles } from '../styles/SessionLoadingScreen.styles'
import { colors } from '../theme/colors'

type Props = {
  message?: string
  onRetry?: () => void
  onLogout?: () => void
}

// Pokazuję spinner podczas sprawdzania sesji albo błąd z opcją ponowienia i wylogowania.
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
