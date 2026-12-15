import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import { colors } from '../theme/colors'

import type {
  AuthSession,
} from '../types/auth'

type Props = {
  session: AuthSession
  onLogout: () => void
  onChangePassword: () => void
}

const roleNames: Record<string, string> = {
  Administrator: 'Administrator',
  Manager: 'Kierownik magazynu',
  WarehouseWorker: 'Magazynier',
}

export default function SessionScreen({
  session,
  onLogout,
  onChangePassword,
}: Props) {
  const { user } = session

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
    >
      <View style={styles.logo}>
        <Text style={styles.logoText}>
          WMS
        </Text>
      </View>

      <Text style={styles.title}>
        Warehouse Mobile
      </Text>

      <View style={styles.card}>
        <Text style={styles.success}>
          Zalogowano prawidłowo
        </Text>

        <Text style={styles.welcome}>
          Witaj, {user.fullName}
        </Text>

        <Text style={styles.label}>
          Adres e-mail
        </Text>

        <Text style={styles.value}>
          {user.email}
        </Text>

        <Text style={styles.label}>
          Rola użytkownika
        </Text>

        {user.roles.map(role => (
          <Text
            key={role}
            style={styles.value}
          >
            {roleNames[role] ?? role}
          </Text>
        ))}

        <View style={styles.divider} />

        <Text style={styles.label}>
          Sesja ważna do
        </Text>

        <Text style={styles.value}>
          {new Date(
            session.expiresAtUtc,
          ).toLocaleString('pl-PL')}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.description}>
          Sesja została zweryfikowana
          przez serwer. Moduły magazynowe
          zostaną dodane w kolejnych etapach.
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={onChangePassword}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.secondaryPressed,
          ]}
        >
          <Text style={styles.secondaryText}>
            Zmień hasło
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={onLogout}
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.logoutText}>
            Wyloguj się
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 64,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    elevation: 3,
  },

  success: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 14,
  },

  welcome: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 22,
  },

  label: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 10,
    marginBottom: 5,
  },

  value: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 20,
  },

  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },

  secondaryButton: {
    marginTop: 24,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryPressed: {
    backgroundColor: colors.background,
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },

  warningText: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 20,
  },

  logoutButton: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },

  logoutText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 15,
  },
})
