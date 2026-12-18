import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  BackHandler,
  Pressable,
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

import GoodsReceiptsScreen
  from '../screens/GoodsReceiptsScreen'

import PutawayScreen
  from '../screens/PutawayScreen'

import MovementsScreen
  from '../screens/MovementsScreen'

import PickingModuleScreen
  from '../screens/PickingModuleScreen'

import StockModuleScreen
  from '../screens/StockModuleScreen'

import LogisticUnitsScreen
  from '../screens/LogisticUnitsScreen'

import ProductsScreen
  from '../screens/ProductsScreen'

import {
  BackInterceptorContext,
} from './backInterceptor'

import type {
  BackInterceptor,
  RegisterBackInterceptor,
} from './backInterceptor'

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

import type {
  WarehouseLookupTarget,
} from '../types/warehouseLookup'

import { styles } from '../styles/WarehouseNavigator.styles'

// Opisuję dane przekazywane do widoku magazynów.
type Props = {
  session: AuthSession
  onChangePassword: () => void
  onLogout: () => void
  onSessionInvalid: () => void
}

// Obsługuję część aplikacji odpowiedzialną za magazynów.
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

// Obsługuję magazyn.
export default function WarehouseNavigator({
  session,
  onChangePassword,
  onLogout,
  onSessionInvalid,
}: Props) {
  const [route, setRoute] =
    useState<WarehouseRoute>('dashboard')

  const backInterceptorsRef =
    useRef<BackInterceptor[]>([])

  const registerBackInterceptor =
    useCallback<RegisterBackInterceptor>(
      interceptor => {
        backInterceptorsRef.current = [
          ...backInterceptorsRef.current,
          interceptor,
        ]

        return () => {
          backInterceptorsRef.current =
            backInterceptorsRef.current.filter(
              item => item !== interceptor,
            )
        }
      },
      [],
    )

  const [lookupTarget, setLookupTarget] =
    useState<WarehouseLookupTarget | null>(
      null,
    )

  const hasWarehouseAccess =
    canAccessWarehouse(session.user.roles)

  const activeRoute =
    !hasWarehouseAccess &&
    route !== 'dashboard' &&
    route !== 'account'
      ? 'dashboard'
      : route

  const activeLookupTarget =
    hasWarehouseAccess &&
    lookupTarget?.route === activeRoute
      ? lookupTarget
      : null

  const navigate = useCallback(
    (nextRoute: WarehouseRoute) => {
      if (
        nextRoute !== 'dashboard' &&
        nextRoute !== 'account' &&
        !hasWarehouseAccess
      ) {
        return
      }

      setLookupTarget(null)
      setRoute(nextRoute)
    },
    [hasWarehouseAccess],
  )

  const openLookupResult = useCallback(
    (target: WarehouseLookupTarget) => {
      if (!hasWarehouseAccess) {
        return
      }

      setLookupTarget(target)
      setRoute(target.route)
    },
    [hasWarehouseAccess],
  )

  const goBack = useCallback(() => {
    if (activeLookupTarget) {
      navigate('scanner')
    } else {
      navigate('dashboard')
    }
  }, [activeLookupTarget, navigate])

  // Odświeżam dane po zmianie parametrów widoku.
  useEffect(() => {
    if (!hasWarehouseAccess) {
      setLookupTarget(null)

      setRoute(current =>
        current === 'account'
          ? 'account'
          : 'dashboard',
      )
    }
  }, [hasWarehouseAccess])

  // Odświeżam dane po zmianie parametrów widoku.
  useEffect(() => {
    const subscription =
      BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          const interceptors =
            backInterceptorsRef.current

          if (interceptors.length > 0) {
            interceptors[
              interceptors.length - 1
            ]()
            return true
          }

          if (activeRoute === 'dashboard') {
            return false
          }

          goBack()
          return true
        },
      )

    return () => {
      subscription.remove()
    }
  }, [activeRoute, goBack])

  // Obsługuję magazynów.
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
        return (
          <ScannerScreen
            token={session.accessToken}
            onOpenResult={openLookupResult}
            onSessionInvalid={onSessionInvalid}
          />
        )

      case 'receipts':
        return (
          <GoodsReceiptsScreen
            token={session.accessToken}
            onSessionInvalid={onSessionInvalid}
          />
        )

      case 'putaway':
        return (
          <PutawayScreen
            token={session.accessToken}
            onSessionInvalid={onSessionInvalid}
          />
        )

      case 'movements':
        return (
          <MovementsScreen
            token={session.accessToken}
            onSessionInvalid={onSessionInvalid}
          />
        )

      case 'picking':
        return (
          <PickingModuleScreen
            key={session.user.id}
            session={session}
            onSessionInvalid={onSessionInvalid}
          />
        )

      case 'stock':
        return (
          <StockModuleScreen
            token={session.accessToken}
            onSessionInvalid={onSessionInvalid}
          />
        )

      case 'logistic-units': {
        const target =
          activeLookupTarget?.route ===
            'logistic-units'
            ? activeLookupTarget
            : null

        return (
          <LogisticUnitsScreen
            key={
              target
                ? `unit-${target.id}`
                : 'units-list'
            }
            token={session.accessToken}
            onSessionInvalid={onSessionInvalid}
            initialId={target?.id}
            initialCode={target?.code}
          />
        )
      }

      case 'products': {
        const target =
          activeLookupTarget?.route ===
            'products'
            ? activeLookupTarget
            : null

        return (
          <ProductsScreen
            key={
              target
                ? `product-${target.id}`
                : 'products-list'
            }
            token={session.accessToken}
            onSessionInvalid={onSessionInvalid}
            initialId={target?.id}
            initialCode={target?.code}
          />
        )
      }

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
              activeLookupTarget
                ? 'Wróć do skanera'
                : 'Wróć do ekranu głównego'
            }
            onPress={goBack}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.backPressed,
            ]}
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
        <BackInterceptorContext
          value={registerBackInterceptor}
        >
          {renderScreen()}
        </BackInterceptorContext>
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
                tab.route === 'scanner' &&
                activeLookupTarget !== null
              ) ||
              (
                tab.route === 'dashboard' &&
                activeRoute !== 'scanner' &&
                activeRoute !== 'account' &&
                activeLookupTarget === null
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
                style={({ pressed }) => [
                  styles.tab,
                  active && styles.activeTab,
                  pressed && styles.tabPressed,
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
