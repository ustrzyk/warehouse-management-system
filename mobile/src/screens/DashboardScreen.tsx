import {
  ScrollView,
  Text,
  View,
} from 'react-native'

import DashboardTile
  from '../components/DashboardTile'

import {
  canAccessWarehouse,
  warehouseModules,
} from '../navigation/routes'

import type {
  WarehouseRoute,
} from '../navigation/routes'

import type {
  AuthSession,
} from '../types/auth'

import { parseUtcDate } from '../utils/utcDate'

import { styles } from '../styles/DashboardScreen.styles'

type Props = {
  session: AuthSession
  onNavigate: (route: WarehouseRoute) => void
}

// Tłumaczę techniczne nazwy ról na polskie etykiety.
const roleNames: Record<string, string> = {
  Administrator: 'Administrator',
  Manager: 'Kierownik magazynu',
  WarehouseWorker: 'Magazynier',
}

// Pokazuję panel główny z danymi sesji i kafelkami modułów magazynowych.
export default function DashboardScreen({
  session,
  onNavigate,
}: Props) {
  const hasWarehouseAccess =
    canAccessWarehouse(session.user.roles)

  // Bez uprawnień magazynowych zostawiam użytkownikowi tylko moduł konta.
  const modules = warehouseModules.filter(
    module =>
      module.route === 'account' ||
      hasWarehouseAccess,
  )

  const roles = session.user.roles
    .map(role => roleNames[role] ?? role)
    .join(', ')

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>
              WMS
            </Text>
          </View>

          <View style={styles.brand}>
            <Text style={styles.brandTitle}>
              Warehouse Mobile
            </Text>

            <Text style={styles.brandSubtitle}>
              Panel magazynowy
            </Text>
          </View>
        </View>

        <Text style={styles.welcome}>
          Witaj, {session.user.fullName}
        </Text>

        <Text style={styles.roles}>
          {roles || 'Brak przypisanej roli'}
        </Text>

        <View style={styles.sessionRow}>
          <View style={styles.statusDot} />

          <Text style={styles.sessionText}>
            Sesja aktywna
          </Text>
        </View>

        <Text style={styles.expiration}>
          Sesja ważna do:{' '}
          {parseUtcDate(
            session.expiresAtUtc,
          ).toLocaleTimeString('pl-PL')}
        </Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>
          Operacje magazynowe
        </Text>

        <Text style={styles.sectionDescription}>
          Wybierz moduł, aby rozpocząć pracę.
        </Text>

        {!hasWarehouseAccess && (
          <View style={styles.warning}>
            <Text style={styles.warningText}>
              Twoje konto nie posiada uprawnień
              do operacji magazynowych.
            </Text>
          </View>
        )}

        <View style={styles.grid}>
          {modules.map(module => (
            <DashboardTile
              key={module.route}
              module={module}
              onPress={() => {
                onNavigate(module.route)
              }}
            />
          ))}
        </View>

        <Text style={styles.footer}>
          Warehouse Management System • 0.1.0
        </Text>
      </View>
    </ScrollView>
  )
}
