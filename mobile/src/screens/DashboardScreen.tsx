import {
  ScrollView,
  StyleSheet,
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

import { colors } from '../theme/colors'

type Props = {
  session: AuthSession
  onNavigate: (route: WarehouseRoute) => void
}

const roleNames: Record<string, string> = {
  Administrator: 'Administrator',
  Manager: 'Kierownik magazynu',
  WarehouseWorker: 'Magazynier',
}

export default function DashboardScreen({
  session,
  onNavigate,
}: Props) {
  const hasWarehouseAccess =
    canAccessWarehouse(session.user.roles)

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
          {new Date(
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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
  },

  header: {
    backgroundColor: colors.text,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 26,
  },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },

  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  logoText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '800',
  },

  brand: {
    flex: 1,
  },

  brandTitle: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
  },

  brandSubtitle: {
    color: '#bfdbfe',
    fontSize: 12,
    marginTop: 3,
  },

  welcome: {
    color: colors.white,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
  },

  roles: {
    color: '#bfdbfe',
    fontSize: 14,
  },

  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
  },

  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4ade80',
  },

  sessionText: {
    color: '#dcfce7',
    fontSize: 12,
    fontWeight: '600',
  },

  expiration: {
    color: '#bfdbfe',
    fontSize: 12,
    marginTop: 6,
  },

  content: {
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 16,
  },

  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },

  sectionDescription: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: 20,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  warning: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#fffbeb',
    marginBottom: 16,
  },

  warningText: {
    color: colors.warning,
    fontSize: 14,
    lineHeight: 20,
  },

  footer: {
    color: colors.textSecondary,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
  },
})
