import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import DashboardScreen
  from '../screens/DashboardScreen'

import ModuleScreen
  from '../screens/ModuleScreen'

import ScannerScreen
  from '../screens/ScannerScreen'

import SessionScreen
  from '../screens/SessionScreen'

import LogisticUnitsScreen
  from '../screens/LogisticUnitsScreen'

import ProductsScreen
  from '../screens/ProductsScreen'

import {
  canAccessWarehouse,
  routeTitles,
} from './routes'

import type {
  WarehouseRoute,
} from './routes'

import type {
  AuthSession,
} from '../types/auth'

import { colors } from '../theme/colors'

type Props = {
  session: AuthSession
  onChangePassword: () => void
  onLogout: () => void
}

type Tab = {
  route: WarehouseRoute
  title: string
  icon: string
}

const tabs: readonly Tab[] = [
  {
    route: 'dashboard',
    title: 'Start',
    icon: '⌂',
  },
  {
    route: 'scanner',
    title: 'Skaner',
    icon: '▥',
  },
  {
    route: 'account',
    title: 'Konto',
    icon: '●',
  },
]

export default function WarehouseNavigator({
  session,
  onChangePassword,
  onLogout,
}: Props) {
  const [route, setRoute] =
    useState<WarehouseRoute>('dashboard')

  const hasWarehouseAccess =
    canAccessWarehouse(session.user.roles)

  const activeRoute =
    !hasWarehouseAccess &&
    route !== 'dashboard' &&
    route !== 'account'
      ? 'dashboard'
      : route

  const navigate = useCallback(
    (nextRoute: WarehouseRoute) => {
      if (
        nextRoute !== 'dashboard' &&
        nextRoute !== 'account' &&
        !hasWarehouseAccess
      ) {
        return
      }

      setRoute(nextRoute)
    },
    [hasWarehouseAccess],
  )

  useEffect(() => {
    const subscription =
      BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (activeRoute === 'dashboard') {
            return false
          }

          setRoute('dashboard')
          return true
        },
      )

    return () => {
      subscription.remove()
    }
  }, [activeRoute])

  function renderScreen() {
    switch (activeRoute) {
      case 'dashboard':
        return (
          <DashboardScreen
            session={session}
            onNavigate={navigate}
          />
        )

      case 'scanner':
        return <ScannerScreen />

      case 'logistic-units':
        return (
          <LogisticUnitsScreen
            token={session.accessToken}
            onSessionInvalid={onLogout}
          />
        )

      case 'products':
        return (
          <ProductsScreen
            token={session.accessToken}
            onSessionInvalid={onLogout}
          />
        )

      case 'account':
        return (
          <SessionScreen
            session={session}
            onLogout={onLogout}
            onChangePassword={onChangePassword}
          />
        )

      default:
        return (
          <ModuleScreen route={activeRoute} />
        )
    }
  }

  return (
    <View style={styles.screen}>
      {activeRoute !== 'dashboard' && (
        <View style={styles.toolbar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              'Wróć do ekranu głównego'
            }
            onPress={() => {
              navigate('dashboard')
            }}
            style={styles.backButton}
          >
            <Text style={styles.backIcon}>
              ‹
            </Text>
          </Pressable>

          <Text style={styles.toolbarTitle}>
            {routeTitles[activeRoute]}
          </Text>
        </View>
      )}

      <View style={styles.content}>
        {renderScreen()}
      </View>

      <View style={styles.bottomBar}>
        {tabs
          .filter(
            tab =>
              tab.route !== 'scanner' ||
              hasWarehouseAccess,
          )
          .map(tab => {
            const active =
              activeRoute === tab.route ||
              (
                tab.route === 'dashboard' &&
                activeRoute !== 'scanner' &&
                activeRoute !== 'account'
              )

            return (
              <Pressable
                key={tab.route}
                accessibilityRole="tab"
                accessibilityState={{
                  selected: active,
                }}
                onPress={() => {
                  navigate(tab.route)
                }}
                style={[
                  styles.tab,
                  active && styles.activeTab,
                ]}
              >
                <Text
                  style={[
                    styles.tabIcon,
                    active && styles.activeText,
                  ]}
                >
                  {tab.icon}
                </Text>

                <Text
                  style={[
                    styles.tabTitle,
                    active && styles.activeText,
                  ]}
                >
                  {tab.title}
                </Text>
              </Pressable>
            )
          })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 44,
  },

  toolbar: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },

  backIcon: {
    color: colors.primary,
    fontSize: 36,
    lineHeight: 40,
  },

  toolbarTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },

  content: {
    flex: 1,
  },

  bottomBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 24,
  },

  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 3,
  },

  activeTab: {
    backgroundColor: '#eff6ff',
  },

  tabIcon: {
    fontSize: 24,
    color: colors.textSecondary,
  },

  tabTitle: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },

  activeText: {
    color: colors.primary,
  },
})
