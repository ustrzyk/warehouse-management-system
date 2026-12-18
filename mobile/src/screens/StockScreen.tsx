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
  getStockPositions,
} from '../api/stockApi'

import {
  getActiveWarehouses,
} from '../api/warehousesApi'

import {
  getProducts,
} from '../api/productsApi'

import {
  collectPagedResults,
} from '../utils/collectPagedResults'

import BarcodeScanner
  from '../components/BarcodeScanner'

import StockPositionCard
  from '../components/StockPositionCard'

import type {
  StockPosition,
  StockPositionQuery,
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
  from '../styles/StockScreen.styles'

type Props = {
  token: string
  onSessionInvalid: () => void
}

type CameraMode =
  | 'search'
  | 'batch'
  | 'location'
  | null

const PAGE_SIZE = 20

export default function StockScreen({
  token,
  onSessionInvalid,
}: Props) {
  const [search, setSearch] = useState('')
  const [batchNumber, setBatchNumber] = useState('')
  const [locationCode, setLocationCode] = useState('')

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

  const [showFilters, setShowFilters] =
    useState(false)

  const [cameraMode, setCameraMode] =
    useState<CameraMode>(null)

  const [query, setQuery] =
    useState<StockPositionQuery>({
      page: 1,
      pageSize: PAGE_SIZE,
    })

  const [result, setResult] =
    useState<PagedResult<StockPosition> | null>(
      null,
    )

  const [settledStockRequest, setSettledStockRequest] =
    useState<{
      token: string
      query: StockPositionQuery
    } | null>(null)

  const [errorMessage, setErrorMessage] = useState('')
  const [scanMessage, setScanMessage] = useState('')

  const [resolvingScan, setResolvingScan] =
    useState(false)

  const scanControllerRef =
    useRef<AbortController | null>(null)

  const invalidSessionRef =
    useRef(onSessionInvalid)

  const warehouseLoading =
    settledWarehouseRequest?.token !== token ||
    settledWarehouseRequest?.attempt !==
      warehouseAttempt

  const loading =
    settledStockRequest?.token !== token ||
    settledStockRequest?.query !== query

  useEffect(() => {
    invalidSessionRef.current =
      onSessionInvalid
  }, [onSessionInvalid])

  useEffect(() => {
    const controller = new AbortController()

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

  useEffect(() => {
    const controller = new AbortController()

    async function loadStock() {
      try {
        const response =
          await getStockPositions(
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
            : 'Nie udało się pobrać stanów magazynowych.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setSettledStockRequest({
            token,
            query,
          })
        }
      }
    }

    void loadStock()

    return () => {
      controller.abort()
    }
  }, [token, query])

  useEffect(() => {
    return () => {
      scanControllerRef.current?.abort()
      scanControllerRef.current = null
    }
  }, [])

  function applyFilters(
    nextSearch = search,
    nextBatch = batchNumber,
    nextLocation = locationCode,
  ) {
    const normalizedSearch =
      nextSearch.trim()

    const normalizedBatch =
      nextBatch.trim()

    const normalizedLocation =
      nextLocation.trim()

    if (
      normalizedSearch.length > 100 ||
      normalizedBatch.length > 100 ||
      normalizedLocation.length > 50
    ) {
      setErrorMessage(
        'Przekroczono dopuszczalną długość filtra.',
      )
      return
    }

    Keyboard.dismiss()

    setCameraMode(null)
    setErrorMessage('')
    setResult(null)

    setQuery({
      warehouseId,
      search: normalizedSearch,
      batchNumber: normalizedBatch,
      locationCode: normalizedLocation,
      page: 1,
      pageSize: PAGE_SIZE,
    })
  }

  function cancelScanResolution() {
    scanControllerRef.current?.abort()
    scanControllerRef.current = null

    setResolvingScan(false)
  }

  function resetFilters() {
    cancelScanResolution()

    Keyboard.dismiss()

    setSearch('')
    setBatchNumber('')
    setLocationCode('')
    setWarehouseId(undefined)

    setCameraMode(null)
    setShowWarehouses(false)

    setScanMessage('')
    setErrorMessage('')
    setResult(null)

    setQuery({
      page: 1,
      pageSize: PAGE_SIZE,
    })
  }

  function retryWarehouses() {
    setWarehouseError('')
    setWarehouseAttempt(previous => previous + 1)
  }

  function refreshStock() {
    setResult(null)
    setErrorMessage('')
    setQuery(previous => ({
      ...previous,
    }))
  }

  async function resolveScannedProduct(
    code: string,
  ) {
    cancelScanResolution()

    const controller = new AbortController()

    scanControllerRef.current = controller

    setResolvingScan(true)
    setScanMessage('')
    setErrorMessage('')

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

      if (products.length > 1) {
        setErrorMessage(
          'Kod odpowiada kilku produktom. ' +
            'Wprowadź właściwy kod produktu ręcznie.',
        )

        return
      }

      const resolvedCode =
        products.length === 1
          ? products[0].code
          : code

      setSearch(resolvedCode)

      if (resolvedCode !== code) {
        setScanMessage(
          `Rozpoznano produkt: ${resolvedCode}`,
        )
      }

      applyFilters(resolvedCode)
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
        'Nie udało się rozpoznać kodu. ' +
          'Spróbuj ponownie.',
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

  function handleScan(scan: ScanResult) {
    const mode = cameraMode
    const code = normalizeBarcode(scan.code)

    setCameraMode(null)

    const validationError =
      validateBarcode(code)

    const maximumLength =
      mode === 'location' ? 50 : 100

    if (
      validationError ||
      code.length > maximumLength
    ) {
      setErrorMessage(
        validationError ??
          'Zeskanowany kod jest zbyt długi.',
      )
      return
    }

    if (mode === 'search') {
      void resolveScannedProduct(code)
    } else if (mode === 'batch') {
      setBatchNumber(code)

      applyFilters(
        search,
        code,
        locationCode,
      )
    } else if (mode === 'location') {
      setLocationCode(code)

      applyFilters(
        search,
        batchNumber,
        code,
      )
    }
  }

  function openScanner(mode: CameraMode) {
    Keyboard.dismiss()

    setErrorMessage('')
    setScanMessage('')
    setCameraMode(mode)
  }

  function changePage(page: number) {
    if (page < 1 || loading || resolvingScan) {
      return
    }

    setResult(null)
    setErrorMessage('')

    setQuery(previous => ({
      ...previous,
      page,
    }))
  }

  const selectedWarehouse =
    warehouses.find(
      warehouse => warehouse.id === warehouseId,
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

  const locked = resolvingScan

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          Fizyczne stany magazynowe
        </Text>

        <Text style={styles.description}>
          Sprawdź ilość towaru, partie,
          palety i miejsca składowania.
        </Text>

        {cameraMode !== null ? (
          <BarcodeScanner
            onScan={handleScan}
            onCancel={() => {
              setCameraMode(null)
            }}
          />
        ) : (
          <>
            <Text style={styles.label}>
              Produkt lub paleta
            </Text>

            <TextInput
              accessibilityLabel="Produkt lub kod palety"
              style={styles.input}
              value={search}
              onChangeText={value => {
                setSearch(value)
                setScanMessage('')
              }}
              editable={!locked}
              placeholder="Kod, nazwa lub paleta"
              placeholderTextColor={
                colors.textSecondary
              }
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={100}
              returnKeyType="search"
              onSubmitEditing={event => {
                if (!locked) {
                  applyFilters(
                    event.nativeEvent.text,
                  )
                }
              }}
            />

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                disabled={locked}
                onPress={() => {
                  applyFilters()
                }}
                style={[
                  styles.button,
                  styles.flexButton,
                  locked && styles.disabled,
                ]}
              >
                <Text style={styles.buttonText}>
                  Wyszukaj
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={locked}
                onPress={() => {
                  openScanner('search')
                }}
                style={[
                  styles.secondaryButton,
                  styles.flexButton,
                  locked && styles.disabled,
                ]}
              >
                <Text style={styles.secondaryText}>
                  Skanuj
                </Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={locked}
              onPress={() => {
                setShowFilters(previous => !previous)
              }}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                {showFilters
                  ? 'Ukryj dodatkowe filtry'
                  : 'Pokaż dodatkowe filtry'}
              </Text>
            </Pressable>

            {showFilters && (
              <>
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
                      onPress={() => {
                        retryWarehouses()
                      }}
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
                      disabled={locked}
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
                          disabled={locked}
                          onPress={() => {
                            setWarehouseId(undefined)
                            setShowWarehouses(false)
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
                                warehouse.id === warehouseId,
                            }}
                            disabled={locked}
                            onPress={() => {
                              setWarehouseId(warehouse.id)
                              setShowWarehouses(false)
                            }}
                            style={[
                              styles.option,
                              warehouse.id === warehouseId &&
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

                <Text style={styles.label}>
                  Numer partii
                </Text>

                <View style={styles.buttonRow}>
                  <TextInput
                    accessibilityLabel="Numer partii"
                    style={[
                      styles.input,
                      styles.flexButton,
                    ]}
                    value={batchNumber}
                    onChangeText={setBatchNumber}
                    editable={!locked}
                    placeholder="Dowolna partia"
                    placeholderTextColor={
                      colors.textSecondary
                    }
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={100}
                  />

                  <Pressable
                    accessibilityRole="button"
                    disabled={locked}
                    onPress={() => {
                      openScanner('batch')
                    }}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryText}>
                      Skanuj
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.label}>
                  Kod lokalizacji
                </Text>

                <View style={styles.buttonRow}>
                  <TextInput
                    accessibilityLabel="Kod lokalizacji"
                    style={[
                      styles.input,
                      styles.flexButton,
                    ]}
                    value={locationCode}
                    onChangeText={setLocationCode}
                    editable={!locked}
                    placeholder="Dowolna lokalizacja"
                    placeholderTextColor={
                      colors.textSecondary
                    }
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={50}
                  />

                  <Pressable
                    accessibilityRole="button"
                    disabled={locked}
                    onPress={() => {
                      openScanner('location')
                    }}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryText}>
                      Skanuj
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  accessibilityRole="button"
                  disabled={locked}
                  onPress={() => {
                    applyFilters()
                  }}
                  style={[
                    styles.button,
                    locked && styles.disabled,
                  ]}
                >
                  <Text style={styles.buttonText}>
                    Zastosuj filtry
                  </Text>
                </Pressable>
              </>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={resetFilters}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                Wyczyść wszystkie filtry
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
          Stan fizyczny
        </Text>

        <Text style={styles.description}>
          Wyświetlane ilości oznaczają towar
          znajdujący się na odłożonych paletach.
          Nie uwzględniają odjęcia rezerwacji.
        </Text>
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
              ? 'Rozpoznawanie kodu...'
              : 'Pobieranie stanów magazynowych...'}
          </Text>
        </View>
      ) : result ? (
        <>
          <Text style={styles.title}>
            Wyniki wyszukiwania
          </Text>

          <Text style={styles.description}>
            Znaleziono pozycji magazynowych: {
              result.totalCount
            }
          </Text>

          {(query.search ||
            query.batchNumber ||
            query.locationCode ||
            query.warehouseId !== undefined) && (
            <View style={styles.infoBox}>
              <Text style={styles.infoTitle}>
                Zastosowane filtry
              </Text>

              {!!query.search && (
                <Text style={styles.description}>
                  Wyszukiwanie: {query.search}
                </Text>
              )}

              {!!query.batchNumber && (
                <Text style={styles.description}>
                  Partia: {query.batchNumber}
                </Text>
              )}

              {!!query.locationCode && (
                <Text style={styles.description}>
                  Lokalizacja: {query.locationCode}
                </Text>
              )}

              {query.warehouseId !== undefined && (
                <Text style={styles.description}>
                  Magazyn: {
                    warehouses.find(
                      warehouse =>
                        warehouse.id === query.warehouseId,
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
                Nie znaleziono towaru
                spełniającego wybrane kryteria.
              </Text>
            </View>
          ) : (
            result.items.map((position, index) => (
              <StockPositionCard
                key={
                  `${position.logisticUnitId}-` +
                  `${position.productId}-` +
                  `${position.productBatchId ?? 'none'}-` +
                  `${index}`
                }
                position={position}
              />
            ))
          )}

          {totalPages > 1 && (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                disabled={currentPage <= 1}
                onPress={() => {
                  changePage(currentPage - 1)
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
                disabled={currentPage >= totalPages}
                onPress={() => {
                  changePage(currentPage + 1)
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
            onPress={refreshStock}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Odśwież stany magazynowe
            </Text>
          </Pressable>
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={refreshStock}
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
        Stany magazynowe
      </Text>
    </ScrollView>
  )
}
