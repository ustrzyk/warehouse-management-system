import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native'

import type {
  SessionVerificationState,
} from '../auth/useAuthSession'

import { colors } from '../theme/colors'

import { styles }
  from '../styles/SessionVerificationModal.styles'

// Opisuję dane przekazywane do widoku systemu magazynowego.
type Props = {
  verification: SessionVerificationState
  onRetry: () => void
  onLogout: () => void
}

// Obsługuję sesję.
export default function SessionVerificationModal({
  verification,
  onRetry,
  onLogout,
}: Props) {
  const checking =
    verification.status === 'checking'

  return (
    <Modal
      visible={
        verification.status !== 'idle'
      }
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        // Blokada pozostaje aktywna do zakończenia weryfikacji.
      }}
    >
      <View style={styles.overlay}>
        <View
          accessibilityViewIsModal
          style={styles.card}
        >
          <View style={styles.iconBox}>
            {checking ? (
              <ActivityIndicator
                color={colors.primary}
                size="large"
              />
            ) : (
              <Text style={styles.warningIcon}>
                !
              </Text>
            )}
          </View>

          <Text style={styles.title}>
            {checking
              ? 'Weryfikacja sesji'
              : 'Sesja wymaga weryfikacji'}
          </Text>

          <Text
            accessibilityLiveRegion="polite"
            style={styles.description}
          >
            {verification.status === 'error'
              ? verification.message
              : 'Sprawdzanie uprawnień użytkownika.'}
          </Text>

          {checking && (
            <Text style={styles.description}>
              Aktualny ekran pozostanie zachowany.
            </Text>
          )}

          {verification.status === 'error' && (
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              style={styles.button}
            >
              <Text style={styles.buttonText}>
                Sprawdź ponownie
              </Text>
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={onLogout}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Wyloguj się
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}
