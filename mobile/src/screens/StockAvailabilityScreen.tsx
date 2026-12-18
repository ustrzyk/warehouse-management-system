import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import { ApiError } from '../api/apiError'

import {
  getStockAvailability,
} from '../api/stockApi'

import {
  getActiveWarehouses,
} from '../api/warehousesApi'

import { getProducts } from '../api/productsApi'

import {
  collectPagedResults,
} from '../utils/collectPagedResults'

import BarcodeScanner
  from '../components/BarcodeScanner'

import StockAvailabilityCard
  from '../components/StockAvailabilityCard'

import type {
  StockAvailability,
  StockAvailabilityQuery,
} from '../types/stock'

import type {
  Warehouse,
} from '../types/warehouses'

import type {
  PagedResult,
} from '../types/common'

import type {
  ScanResult,
} from '../types/scanner'

import {
  normalizeBarcode,
  validateBarcode,
  isSameEan,
} from '../utils/barcodeValidation'

import { colors } from '../theme/colors'

import { styles }
  from '../styles/StockAvailabilityScreen.styles'

// Opisuję dane przekazywane do widoku stanów magazynowych.
type Props = {
  token: string
  onSessionInvalid: () => void
}

const PAGE_SIZE = 20

const simulationScenarios = [
  {
    label: 'Zwykły zapas',
    physicalQuantity: 100,
    outstandingQuantity: 0,
  },
  {
    label: 'Pobranie 10',
    physicalQuantity: 90,
    outstandingQuantity: 20,
  },
  {
    label: 'Pełna rezerwacja',
    physicalQuantity: 30,
    outstandingQuantity: 30,
  },
  {
    label: 'Niedobór',
    physicalQuantity: 20,
    outstandingQuantity: 30,
  },
] as const

// Obsługuję stan magazynowy.
export default function StockAvailabilityScreen({
  token,
  onSessionInvalid,
}: Props) {
  const [search, setSearch] = useState('')
  const [showSimulator, setShowSimulator] =
    useState(false)

  const [simulation, setSimulation] = useState({
    physicalQuantity: 100,
    outstandingQuantity: 30,
  })

  const [warehouseId, setWarehouseId] =
    useState<number | undefined>(undefined)

  const [warehouses, setWarehouses] =
    useState<Warehouse[]>([])

  const [settledWarehouseRequest, setSettledWarehouseRequest] =
    useState<{
      token: string
      attempt: number
    } | null>(null)

  const [warehouseError, setWarehouseError] =
    useState('')

  const [warehouseAttempt, setWarehouseAttempt] =
    useState(0)

  const [showWarehouses, setShowWarehouses] =
    useState(false)

  const [cameraOpen, setCameraOpen] =
    useState(false)

  const [query, setQuery] =
    useState<StockAvailabilityQuery>({
      page: 1,
      pageSize: PAGE_SIZE,
    })

  const [result, setResult] =
    useState<PagedResult<StockAvailability> | null>(
      null,
    )

  const [settledAvailabilityRequest, setSettledAvailabilityRequest] =
    useState<{
      token: string
      query: StockAvailabilityQuery
    } | null>(null)

  const [resolvingScan, setResolvingScan] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const [scanMessage, setScanMessage] =
    useState('')

  const scanControllerRef =
    useRef<AbortController | null>(null)

  const invalidSessionRef =
    useRef(onSessionInvalid)

  const warehouseLoading =
    settledWarehouseRequest?.token !== token ||
    settledWarehouseRequest?.attempt !==
      warehouseAttempt

  const loading =
    settledAvailabilityRequest?.token !== token ||
    settledAvailabilityRequest?.query !== query

  // Utrzymuję aktualną obsługę wygaśnięcia sesji.
  useEffect(() => {
    invalidSessionRef.current =
      onSessionInvalid
  }, [onSessionInvalid])

  // Utrzymuję aktualną obsługę wygaśnięcia sesji.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram magazyn.
    async function loadWarehouses() {
      try {
        const response =
          await getActiveWarehouses(
            token,
            controller.signal,
          )

        if (!controller.signal.aborted) {
          setWarehouses(response)
          setWarehouseError('')
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        if (
          error instanceof ApiError &&
          (
            error.status === 401 ||
            (
              error.status === 403 &&
              error.code ===
                'PASSWORD_CHANGE_REQUIRED'
            )
          )
        ) {
          invalidSessionRef.current()
          return
        }

        setWarehouseError(
          'Nie udało się pobrać magazynów.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setSettledWarehouseRequest({
            token,
            attempt: warehouseAttempt,
          })
        }
      }
    }

    void loadWarehouses()

    return () => {
      controller.abort()
    }
  }, [token, warehouseAttempt])

  // Utrzymuję aktualną obsługę wygaśnięcia sesji.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram dane dotyczące stanów magazynowych.
    async function loadAvailability() {
      try {
        const response =
          await getStockAvailability(
            token,
            query,
            controller.signal,
          )

        if (!controller.signal.aborted) {
          setResult(response)
          setErrorMessage('')
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        if (
          error instanceof ApiError &&
          (
            error.status === 401 ||
            (
              error.status === 403 &&
              error.code ===
                'PASSWORD_CHANGE_REQUIRED'
            )
          )
        ) {
          invalidSessionRef.current()
          return
        }

        setResult(null)
        setErrorMessage(
          error instanceof ApiError
            ? error.message
            : 'Nie udało się pobrać dostępności.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setSettledAvailabilityRequest({
            token,
            query,
          })
        }
      }
    }

    void loadAvailability()

    return () => {
      controller.abort()
    }
  }, [token, query])

  // Synchronizuję stan widoku po zmianie zależności.
  useEffect(() => {
    return () => {
      scanControllerRef.current?.abort()
      scanControllerRef.current = null
    }
  }, [])

  // Obsługuję proces stanów magazynowych.
  function applyFilters(
    value = search,
    selectedWarehouseId = warehouseId,
  ) {
    const normalized = value.trim()

    if (normalized.length > 100) {
      setErrorMessage(
        'Kod może mieć maksymalnie 100 znaków.',
      )
      return
    }

    Keyboard.dismiss()

    setCameraOpen(false)
    setErrorMessage('')
    setResult(null)

    setQuery({
      search: normalized,
      warehouseId: selectedWarehouseId,
      page: 1,
      pageSize: PAGE_SIZE,
    })
  }

  // Anuluję stanów magazynowych.
  function cancelScanResolution() {
    scanControllerRef.current?.abort()
    scanControllerRef.current = null

    setResolvingScan(false)
  }

  // Obsługuję proces stanów magazynowych.
  function resetFilters() {
    cancelScanResolution()

    Keyboard.dismiss()

    setSearch('')
    setWarehouseId(undefined)
    setCameraOpen(false)
    setShowWarehouses(false)
    setErrorMessage('')
    setScanMessage('')
    setResult(null)

    setQuery({
      page: 1,
      pageSize: PAGE_SIZE,
    })
  }

  // Obsługuję zdarzenie dotyczące stanów magazynowych.
  async function handleScan(
    scan: ScanResult,
  ) {
    const code = normalizeBarcode(scan.code)

    setCameraOpen(false)

    const validationError =
      validateBarcode(code)

    if (
      validationError ||
      code.length > 100
    ) {
      setErrorMessage(
        validationError ??
          'Zeskanowany kod jest zbyt długi.',
      )
      return
    }

    cancelScanResolution()

    const controller =
      new AbortController()

    scanControllerRef.current =
      controller

    setResolvingScan(true)
    setErrorMessage('')
    setScanMessage('')

    try {
      const products =
        await collectPagedResults(
          (page, pageSize) =>
            getProducts(
              token,
              {
                search: code,
                page,
                pageSize,
                sortBy: 'code',
              },
              controller.signal,
            ),

          product =>
            product.code.toUpperCase() ===
              code.toUpperCase() ||
            isSameEan(product.ean, code),

          controller.signal,
        )

      if (controller.signal.aborted) {
        return
      }

      if (products.length !== 1) {
        setErrorMessage(
          products.length === 0
            ? 'Nie znaleziono produktu o tym kodzie.'
            : 'Kod odpowiada kilku produktom.',
        )

        return
      }

      const product = products[0]

      setSearch(product.code)

      setScanMessage(
        `Rozpoznano produkt: ${product.code}`,
      )

      applyFilters(product.code)
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      if (
        error instanceof ApiError &&
        (
          error.status === 401 ||
          (
            error.status === 403 &&
            error.code ===
              'PASSWORD_CHANGE_REQUIRED'
          )
        )
      ) {
        invalidSessionRef.current()
        return
      }

      setErrorMessage(
        'Nie udało się rozpoznać produktu.',
      )
    } finally {
      if (
        scanControllerRef.current === controller
      ) {
        scanControllerRef.current = null
        setResolvingScan(false)
      }
    }
  }

  // Pobieram magazyn.
  function selectWarehouse(
    id: number | undefined,
  ) {
    setWarehouseId(id)
    setShowWarehouses(false)
    setErrorMessage('')
    setResult(null)

    setQuery({
      warehouseId: id,
      search: search.trim(),
      page: 1,
      pageSize: PAGE_SIZE,
    })
  }

  // Aktualizuję dane dotyczące stanów magazynowych.
  function changePage(page: number) {
    if (
      page < 1 ||
      loading ||
      resolvingScan
    ) {
      return
    }

    setErrorMessage('')
    setResult(null)

    setQuery(previous => ({
      ...previous,
      page,
    }))
  }

  // Obsługuję magazyn.
  function retryWarehouses() {
    setWarehouseError('')
    setWarehouseAttempt(previous => previous + 1)
  }

  // Odświeżam dane dotyczące stanów magazynowych.
  function refresh() {
    setErrorMessage('')
    setResult(null)

    setQuery(previous => ({
      ...previous,
    }))
  }

  const selectedWarehouse =
    warehouses.find(
      warehouse =>
        warehouse.id === warehouseId,
    )

  const currentPage = result?.page ?? 1

  const totalPages = result
    ? Math.max(
        1,
        Math.ceil(
          result.totalCount /
            result.pageSize,
        ),
      )
    : 1

  const simulatedFreeQuantity =
    simulation.physicalQuantity -
    simulation.outstandingQuantity

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={
        styles.container
      }
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          Dostępność magazynowa
        </Text>

        <Text style={styles.description}>
          Sprawdź stan fizyczny,
          rezerwacje oraz wolny zapas
          poszczególnych produktów.
        </Text>

        {cameraOpen ? (
          <BarcodeScanner
            onScan={scan => {
              void handleScan(scan)
            }}
            onCancel={() => {
              setCameraOpen(false)
            }}
          />
        ) : (
          <>
            <Text style={styles.label}>
              Produkt
            </Text>

            <TextInput
              accessibilityLabel="Kod lub nazwa produktu"
              style={styles.input}
              value={search}
              onChangeText={value => {
                setSearch(value)
                setScanMessage('')
              }}
              editable={!resolvingScan}
              placeholder="Kod lub nazwa produktu"
              placeholderTextColor={
                colors.textSecondary
              }
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={100}
              returnKeyType="search"
              onSubmitEditing={event => {
                if (!resolvingScan) {
                  applyFilters(
                    event.nativeEvent.text,
                  )
                }
              }}
            />

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                disabled={resolvingScan}
                onPress={() => {
                  applyFilters()
                }}
                style={[
                  styles.button,
                  styles.flexButton,
                  resolvingScan &&
                    styles.disabled,
                ]}
              >
                <Text style={styles.buttonText}>
                  Wyszukaj
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={resolvingScan}
                onPress={() => {
                  Keyboard.dismiss()
                  setCameraOpen(true)
                }}
                style={[
                  styles.secondaryButton,
                  styles.flexButton,
                  resolvingScan &&
                    styles.disabled,
                ]}
              >
                <Text style={styles.secondaryText}>
                  Skanuj
                </Text>
              </Pressable>
            </View>

            <Text style={styles.label}>
              Magazyn
            </Text>

            {warehouseLoading ? (
              <ActivityIndicator
                color={colors.primary}
              />
            ) : warehouseError ? (
              <>
                <Text style={styles.errorText}>
                  {warehouseError}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  onPress={retryWarehouses}
                  style={styles.secondaryButton}
                >
                  <Text style={styles.secondaryText}>
                    Ponów pobieranie magazynów
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={resolvingScan}
                  onPress={() => {
                    setShowWarehouses(
                      previous => !previous,
                    )
                  }}
                  style={styles.selectButton}
                >
                  <Text style={styles.value}>
                    {selectedWarehouse?.code ??
                      'Wszystkie magazyny'}
                  </Text>

                  <Text style={styles.secondaryText}>
                    {showWarehouses ? '▲' : '▼'}
                  </Text>
                </Pressable>

                {showWarehouses && (
                  <>
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{
                        checked:
                          warehouseId === undefined,
                      }}
                      disabled={resolvingScan}
                      onPress={() => {
                        selectWarehouse(undefined)
                      }}
                      style={[
                        styles.option,
                        warehouseId === undefined &&
                          styles.optionSelected,
                      ]}
                    >
                      <Text style={styles.value}>
                        Wszystkie magazyny
                      </Text>
                    </Pressable>

                    {warehouses.map(warehouse => (
                      <Pressable
                        key={warehouse.id}
                        accessibilityRole="radio"
                        accessibilityState={{
                          checked:
                            warehouseId ===
                              warehouse.id,
                        }}
                        disabled={resolvingScan}
                        onPress={() => {
                          selectWarehouse(
                            warehouse.id,
                          )
                        }}
                        style={[
                          styles.option,
                          warehouseId ===
                            warehouse.id &&
                            styles.optionSelected,
                        ]}
                      >
                        <Text style={styles.value}>
                          {warehouse.code}
                        </Text>

                        <Text style={styles.description}>
                          {warehouse.name}
                        </Text>
                      </Pressable>
                    ))}
                  </>
                )}
              </>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={resetFilters}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                Wyczyść filtry
              </Text>
            </Pressable>
          </>
        )}

        {!!scanMessage && (
          <Text style={styles.successText}>
            {scanMessage}
          </Text>
        )}
      </View>

      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>
          Jak obliczana jest dostępność?
        </Text>

        <Text style={styles.description}>
          Wolny zapas = stan fizyczny
          minus pozostałe rezerwacje.
        </Text>

        <Text style={styles.description}>
          Rezerwacje obejmują jeszcze
          niepobrane ilości z zamówień
          zwolnionych do kompletacji.
        </Text>

        <Text style={styles.description}>
          Dostępność dotyczy produktu
          w całym magazynie, a nie
          konkretnej palety lub partii.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>
          Symulator dostępności magazynowej
        </Text>

        <Text style={styles.description}>
          Przykładowe scenariusze działają lokalnie
          i nie zmieniają danych API ani SQL Server.
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setShowSimulator(previous => !previous)
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            {showSimulator
              ? 'Ukryj symulator'
              : 'Pokaż symulator'}
          </Text>
        </Pressable>

        {showSimulator && (
          <>
            <View style={styles.infoBox}>
              <Text style={styles.description}>
                Fizycznie: {
                  simulation.physicalQuantity
                } szt.
              </Text>

              <Text style={styles.description}>
                Rezerwacje: {
                  simulation.outstandingQuantity
                } szt.
              </Text>

              <Text style={styles.description}>
                Wolne: {simulatedFreeQuantity} szt.
              </Text>

              <Text
                style={
                  simulatedFreeQuantity < 0
                    ? styles.errorText
                    : simulatedFreeQuantity === 0
                      ? styles.label
                      : styles.successText
                }
              >
                {simulatedFreeQuantity < 0
                  ? `Niedobór: ${Math.abs(
                      simulatedFreeQuantity,
                    )} szt.`
                  : simulatedFreeQuantity === 0
                    ? 'Brak wolnego zapasu'
                    : '✓ Dostępny wolny zapas'}
              </Text>
            </View>

            {simulationScenarios.map(scenario => (
              <Pressable
                key={scenario.label}
                accessibilityRole="button"
                onPress={() => {
                  setSimulation({
                    physicalQuantity:
                      scenario.physicalQuantity,
                    outstandingQuantity:
                      scenario.outstandingQuantity,
                  })
                }}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryText}>
                  {scenario.label}
                </Text>
              </Pressable>
            ))}

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSimulation({
                  physicalQuantity: 100,
                  outstandingQuantity: 30,
                })
              }}
              style={styles.button}
            >
              <Text style={styles.buttonText}>
                Przywróć przykład
              </Text>
            </Pressable>
          </>
        )}
      </View>

      {!!errorMessage && (
        <View style={styles.errorBox}>
          <Text
            accessibilityLiveRegion="polite"
            style={styles.errorText}
          >
            {errorMessage}
          </Text>
        </View>
      )}

      {loading || resolvingScan ? (
        <View style={styles.loading}>
          <ActivityIndicator
            color={colors.primary}
            size="large"
          />

          <Text style={styles.description}>
            {resolvingScan
              ? 'Rozpoznawanie produktu...'
              : 'Pobieranie dostępności...'}
          </Text>
        </View>
      ) : result ? (
        <>
          <Text style={styles.title}>
            Dostępność produktów
          </Text>

          <Text style={styles.description}>
            Liczba wyników: {
              result.totalCount
            }
          </Text>

          {(query.search ||
            query.warehouseId !== undefined) && (
            <View style={styles.infoBox}>
              <Text style={styles.infoTitle}>
                Zastosowane filtry
              </Text>

              {!!query.search && (
                <Text style={styles.description}>
                  Produkt: {query.search}
                </Text>
              )}

              {query.warehouseId !== undefined && (
                <Text style={styles.description}>
                  Magazyn: {
                    warehouses.find(
                      warehouse =>
                        warehouse.id ===
                          query.warehouseId,
                    )?.code ?? query.warehouseId
                  }
                </Text>
              )}
            </View>
          )}

          {result.items.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.title}>
                Brak wyników
              </Text>

              <Text style={styles.description}>
                Nie znaleziono stanów fizycznych
                ani pozostałych rezerwacji
                dla wybranych kryteriów.
              </Text>
            </View>
          ) : (
            result.items.map(availability => (
              <StockAvailabilityCard
                key={
                  `${availability.warehouseId}-` +
                  `${availability.productId}`
                }
                availability={availability}
              />
            ))
          )}

          {totalPages > 1 && (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                disabled={currentPage <= 1}
                onPress={() => {
                  changePage(
                    currentPage - 1,
                  )
                }}
                style={[
                  styles.secondaryButton,
                  styles.flexButton,
                  currentPage <= 1 &&
                    styles.disabled,
                ]}
              >
                <Text style={styles.secondaryText}>
                  ‹ Wstecz
                </Text>
              </Pressable>

              <Text style={styles.description}>
                {currentPage}/{totalPages}
              </Text>

              <Pressable
                accessibilityRole="button"
                disabled={
                  currentPage >= totalPages
                }
                onPress={() => {
                  changePage(
                    currentPage + 1,
                  )
                }}
                style={[
                  styles.secondaryButton,
                  styles.flexButton,
                  currentPage >= totalPages &&
                    styles.disabled,
                ]}
              >
                <Text style={styles.secondaryText}>
                  Dalej ›
                </Text>
              </Pressable>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={refresh}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Odśwież dostępność
            </Text>
          </Pressable>
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={refresh}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            Spróbuj ponownie
          </Text>
        </Pressable>
      )}

      <Text style={styles.footer}>
        Warehouse Management System
        {' • '}
        Dostępność magazynowa
      </Text>
    </ScrollView>
  )
}
