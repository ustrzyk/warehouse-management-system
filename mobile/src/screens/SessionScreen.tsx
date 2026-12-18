import {
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'

import type {
  AuthSession,
} from '../types/auth'

import { parseUtcDate } from '../utils/utcDate'

import { styles } from '../styles/SessionScreen.styles'

type Props = {
  session: AuthSession
  onLogout: () => void
  onChangePassword: () => void
}

// Zamieniam kody ról na czytelne nazwy po polsku.
const roleNames: Record<string, string> = {
  Administrator: 'Administrator',
  Manager: 'Kierownik magazynu',
  WarehouseWorker: 'Magazynier',
}

// Wyświetlam dane zalogowanego konta oraz akcje zmiany hasła i wylogowania.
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
          {parseUtcDate(
            session.expiresAtUtc,
          ).toLocaleString('pl-PL')}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.description}>
          Sesja została zweryfikowana
          przez serwer. Po jej wygaśnięciu
          aplikacja poprosi o ponowne
          zalogowanie.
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
