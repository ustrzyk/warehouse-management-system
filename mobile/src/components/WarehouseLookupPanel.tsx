import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from 'react-native'

import {
  lookupWarehouseCode,
} from '../api/warehouseLookupApi'

import { ApiError } from '../api/apiError'

import {
  getLogisticUnitStatus,
} from '../utils/logisticUnitStatus'

import type {
  WarehouseLookupResult,
  WarehouseLookupTarget,
} from '../types/warehouseLookup'

import { styles } from '../styles/WarehouseLookupPanel.styles'
import { colors } from '../theme/colors'

// Opisuję dane przekazywane do widoku magazynów.
type Props = {
  token: string
  code: string
  onOpen: (
    target: WarehouseLookupTarget,
  ) => void
  onSessionInvalid: () => void
}

// Obsługuję część aplikacji odpowiedzialną za magazynów.
type LookupState =
  | { status: 'loading' }
  | {
      status: 'success'
      result: WarehouseLookupResult
    }
  | {
      status: 'error'
      message: string
    }

// Obsługuję magazyn.
export default function WarehouseLookupPanel({
  token,
  code,
  onOpen,
  onSessionInvalid,
}: Props) {
  const [state, setState] =
    useState<LookupState>({
      status: 'loading',
    })

  const [attempt, setAttempt] =
    useState(0)

  const invalidSessionRef =
    useRef(onSessionInvalid)

  // Odświeżam dane po zmianie parametrów widoku.
  useEffect(() => {
    invalidSessionRef.current =
      onSessionInvalid
  }, [onSessionInvalid])

  // Odświeżam dane po zmianie parametrów widoku.
  useEffect(() => {
    const controller = new AbortController()

    setState({
      status: 'loading',
    })

    // Pobieram magazynów.
    async function load() {
      try {
        const result =
          await lookupWarehouseCode(
            token,
            code,
            controller.signal,
          )

        if (controller.signal.aborted) {
          return
        }

        setState({
          status: 'success',
          result,
        })
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        if (error instanceof ApiError) {
          if (error.status === 401) {
            invalidSessionRef.current()
            return
          }

          if (error.status === 403) {
            setState({
              status: 'error',
              message:
                'Brak uprawnień do wyszukiwania.',
            })

            return
          }
        }

        setState({
          status: 'error',
          message:
            error instanceof ApiError
              ? error.message
              : 'Nie udało się rozpoznać kodu.',
        })
      }
    }

    void load()

    return () => {
      controller.abort()
    }
  }, [token, code, attempt])

  if (state.status === 'loading') {
    return (
      <View style={styles.card}>
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text style={styles.description}>
          Wyszukiwanie kodu w systemie...
        </Text>
      </View>
    )
  }

  if (state.status === 'error') {
    return (
      <View style={styles.card}>
        <Text style={styles.error}>
          Nie udało się wyszukać kodu
        </Text>

        <Text style={styles.description}>
          {state.message}
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAttempt(previous => previous + 1)
          }}
          style={styles.button}
        >
          <Text style={styles.buttonText}>
            Spróbuj ponownie
          </Text>
        </Pressable>
      </View>
    )
  }

  const { logisticUnits, products } =
    state.result

  const totalMatches =
    logisticUnits.length + products.length

  if (totalMatches === 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.warning}>
          Nie rozpoznano kodu
        </Text>

        <Text style={styles.description}>
          Nie znaleziono palety ani produktu
          o podanym kodzie.
        </Text>

        <Text style={styles.description}>
          Kod może należeć do lokalizacji,
          partii lub zamówienia.
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAttempt(previous => previous + 1)
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            Sprawdź ponownie
          </Text>
        </Pressable>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>
          Wyniki rozpoznawania
        </Text>

        <Text style={styles.description}>
          Znaleziono obiektów: {totalMatches}
        </Text>

        {totalMatches > 1 && (
          <Text style={styles.warning}>
            Kod pasuje do kilku obiektów.
            Wybierz właściwy wynik.
          </Text>
        )}
      </View>

      {logisticUnits.map(unit => {
        const status =
          getLogisticUnitStatus(unit.status)

        return (
          <View
            key={`unit-${unit.id}`}
            style={styles.card}
          >
            <Text style={styles.type}>
              Paleta
            </Text>

            <Text style={styles.code}>
              {unit.code}
            </Text>

            <Text
              style={[
                styles.status,
                { color: status.color },
              ]}
            >
              {status.label}
            </Text>

            <Text style={styles.label}>
              Lokalizacja
            </Text>

            <Text style={styles.value}>
              {unit.storageLocationCode
                ?? 'Brak lokalizacji'}
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onOpen({
                  route: 'logistic-units',
                  id: unit.id,
                  code: unit.code,
                })
              }}
              style={styles.button}
            >
              <Text style={styles.buttonText}>
                Otwórz paletę
              </Text>
            </Pressable>
          </View>
        )
      })}

      {products.map(product => (
        <View
          key={`product-${product.id}`}
          style={styles.card}
        >
          <Text style={styles.type}>
            Produkt
          </Text>

          <Text style={styles.code}>
            {product.code}
          </Text>

          <Text style={styles.value}>
            {product.name}
          </Text>

          <Text
            style={[
              styles.status,
              {
                color: product.isActive
                  ? colors.success
                  : colors.textSecondary,
              },
            ]}
          >
            {product.isActive
              ? 'Produkt aktywny'
              : 'Produkt nieaktywny'}
          </Text>

          <Text style={styles.label}>
            Kod EAN
          </Text>

          <Text style={styles.value}>
            {product.ean ?? 'Brak kodu EAN'}
          </Text>

          <Text style={styles.label}>
            Jednostka miary
          </Text>

          <Text style={styles.value}>
            {product.unitOfMeasureName}
            {' ('}
            {product.unitOfMeasureSymbol}
            {')'}
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onOpen({
                route: 'products',
                id: product.id,
                code: product.code,
              })
            }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Otwórz produkt
            </Text>
          </Pressable>
        </View>
      ))}
    </View>
  )
}
