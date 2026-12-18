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
  getWarehouseOrders,
  getWarehouseOrderDetails,
} from '../api/warehouseOrdersApi'

import BarcodeScanner
  from '../components/BarcodeScanner'

import PickingItemForm
  from '../components/PickingItemForm'

import PickingCompletionPanel
  from '../components/PickingCompletionPanel'

import type {
  PagedResult,
} from '../types/common'

import type {
  WarehouseOrder,
  WarehouseOrderDetails,
  WarehouseOrderListQuery,
  WarehouseOrderStatus,
} from '../types/warehouseOrders'

import type {
  PickingProgress,
  PickingItemProgress,
} from '../types/picking'

import {
  normalizeBarcode,
  validateBarcode,
} from '../utils/barcodeValidation'

import {
  getWarehouseOrderStatus,
} from '../utils/warehouseOrderStatus'

import {
  calculatePickingProgress,
} from '../utils/pickingProgress'

import { parseUtcDate } from '../utils/utcDate'

import { colors } from '../theme/colors'

import { useBackInterceptor } from '../navigation/backInterceptor'

import { styles }
  from '../styles/PickingScreen.styles'

// Opisuję dane przekazywane do widoku kompletacji zamówień.
type Props = {
  token: string
  userId: string
  initialOrderId?: number
  onRecoveryRequired: () => void
  onSessionInvalid: () => void
}

// Opisuję dane dotyczące kompletacji zamówień.
type ListQuery =
  WarehouseOrderListQuery & {
    openExactMatch?: boolean
  }

// Opisuję dane dotyczące kompletacji zamówień.
type PickingView =
  | {
      status: 'loading'
      orderId?: number
    }
  | {
      status: 'list'
    }
  | {
      status: 'details'
      details: WarehouseOrderDetails
      progress: PickingProgress
    }
  | {
      status: 'pick-item'
      details: WarehouseOrderDetails
      line: PickingItemProgress
    }
  | {
      status: 'error'
      message: string
      orderId?: number
    }

const filters: readonly {
  value: WarehouseOrderStatus | undefined
  label: string
}[] = [
  {
    value: 'Released',
    label: 'Do kompletacji',
  },
  {
    value: 'Completed',
    label: 'Skompletowane',
  },
  {
    value: undefined,
    label: 'Wszystkie',
  },
]

// Formatuję ilość do wyświetlenia.
function formatQuantity(
  quantity: number,
): string {
  return quantity.toLocaleString('pl-PL', {
    maximumFractionDigits: 3,
  })
}

// Obsługuję widok kompletacji zamówień.
export default function PickingScreen({
  token,
  userId,
  initialOrderId,
  onRecoveryRequired,
  onSessionInvalid,
}: Props) {
  const [search, setSearch] =
    useState('')

  const [cameraOpen, setCameraOpen] =
    useState(false)

  const [inputError, setInputError] =
    useState('')

  const [query, setQuery] =
    useState<ListQuery>({
      status: 'Released',
    })

  const [result, setResult] =
    useState<PagedResult<WarehouseOrder> | null>(
      null,
    )

  const [view, setView] =
    useState<PickingView>(() => ({
      status: 'loading',
      orderId: initialOrderId,
    }))

  const invalidSessionRef =
    useRef(onSessionInvalid)

  // Utrzymuję aktualną obsługę wygaśnięcia sesji.
  useEffect(() => {
    invalidSessionRef.current =
      onSessionInvalid
  }, [onSessionInvalid])

  // Utrzymuję aktualną obsługę wygaśnięcia sesji.
  useEffect(() => {
    if (view.status !== 'loading') {
      return
    }

    const { orderId } = view

    const controller =
      new AbortController()

    const { signal } = controller

    // Pobieram dane dotyczące kompletacji zamówień.
    async function load() {
      try {
        if (orderId !== undefined) {
          const details =
            await getWarehouseOrderDetails(
              token,
              orderId,
              signal,
            )

          if (signal.aborted) {
            return
          }

          const progress =
            calculatePickingProgress(
              details.items,
              details.picks,
            )

          setView({
            status: 'details',
            details,
            progress,
          })

          return
        }

        const {
          openExactMatch,
          ...parameters
        } = query

        const page =
          await getWarehouseOrders(
            token,
            parameters,
            signal,
          )

        if (signal.aborted) {
          return
        }

        setResult(page)

        if (
          openExactMatch &&
          page.totalCount === 1 &&
          page.items.length === 1 &&
          page.items[0].number.toUpperCase() ===
            query.search?.toUpperCase()
        ) {
          setView({
            status: 'loading',
            orderId: page.items[0].id,
          })
        } else {
          setView({
            status: 'list',
          })
        }
      } catch (error) {
        if (signal.aborted) {
          return
        }

        let message =
          'Nie udało się pobrać danych zamówienia.'

        if (error instanceof ApiError) {
          if (
            error.status === 401 ||
            (
              error.status === 403 &&
              error.code ===
                'PASSWORD_CHANGE_REQUIRED'
            )
          ) {
            invalidSessionRef.current()
            return
          }

          if (error.status === 403) {
            message =
              'Brak uprawnień do tej operacji.'
          } else if (error.status === 404) {
            message =
              'Nie znaleziono zamówienia.'
          } else {
            message = error.message
          }
        }

        setView({
          status: 'error',
          message,
          orderId,
        })
      }
    }

    void load()

    return () => {
      controller.abort()
    }
  }, [token, query, view])

  // Pobieram dane dotyczące kompletacji zamówień.
  function loadPage(nextQuery: ListQuery) {
    Keyboard.dismiss()

    setCameraOpen(false)
    setInputError('')
    setResult(null)
    setQuery(nextQuery)

    setView({
      status: 'loading',
    })
  }

  // Obsługuję proces kompletacji zamówień.
  function submitSearch(
    value: string,
    scanned = false,
  ) {
    const code = normalizeBarcode(value)

    const error = code
      ? validateBarcode(code)
      : null

    setCameraOpen(false)

    if (
      error ||
      code.length > 100 ||
      (scanned && !code)
    ) {
      setInputError(
        error ??
          'Wprowadź prawidłowy numer zamówienia.',
      )

      return
    }

    setSearch(code)

    loadPage({
      search: code,

      // Skanowanie sprawdza wszystkie statusy.
      status: scanned
        ? undefined
        : query.status,

      warehouseId: query.warehouseId,
      openExactMatch: Boolean(code),
      page: 1,
    })
  }

  // Aktualizuję dane dotyczące kompletacji zamówień.
  function changePage(page: number) {
    loadPage({
      search: query.search,
      warehouseId: query.warehouseId,
      status: query.status,
      page,
    })
  }

  // Obsługuję proces kompletacji zamówień.
  function resetSearch() {
    setSearch('')

    loadPage({
      status: 'Released',
    })
  }

  // Obsługuję proces kompletacji zamówień.
  function returnToList() {
    loadPage({
      search: query.search,
      warehouseId: query.warehouseId,
      status: query.status,
      page: query.page ?? 1,
    })
  }

  // Obsługuję zamówienie.
  function openNextOrder() {
    setSearch('')

    loadPage({
      status: 'Released',
      warehouseId: query.warehouseId,
      page: 1,
    })
  }

  useBackInterceptor(
    view.status === 'details',
    returnToList,
  )

  const currentPage =
    result?.page ?? 1

  const totalPages = result
    ? Math.max(
        1,
        Math.ceil(
          result.totalCount /
            result.pageSize,
        ),
      )
    : 1

  if (view.status === 'pick-item') {
    const orderId =
      view.details.order.id

    // Odświeżam zamówienie.
    function reloadOrder() {
      setResult(null)

      setView({
        status: 'loading',
        orderId,
      })
    }

    return (
      <ScrollView
        key="pick-item"
        style={styles.screen}
        contentContainerStyle={
          styles.container
        }
        keyboardShouldPersistTaps="handled"
      >
        <PickingItemForm
          token={token}
          userId={userId}
          order={view.details.order}
          line={view.line}
          onPicked={reloadOrder}
          onCancel={reloadOrder}
          onRecoveryRequired={onRecoveryRequired}
          onSessionInvalid={onSessionInvalid}
        />
      </ScrollView>
    )
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={
        styles.container
      }
      keyboardShouldPersistTaps="handled"
    >
      {view.status !== 'details' && (
        <View style={styles.card}>
          <Text style={styles.title}>
            Zamówienia magazynowe
          </Text>

          <Text style={styles.description}>
            Wybierz zamówienie do kompletacji
            lub zeskanuj jego numer.
          </Text>

          {cameraOpen ? (
            <BarcodeScanner
              onScan={scan => {
                submitSearch(
                  scan.code,
                  true,
                )
              }}
              onCancel={() => {
                setCameraOpen(false)
              }}
            />
          ) : (
            <>
              <TextInput
                accessibilityLabel="Numer zamówienia lub klient"
                style={styles.input}
                value={search}
                onChangeText={value => {
                  setSearch(value)
                  setInputError('')
                }}
                placeholder="Numer lub klient"
                placeholderTextColor={
                  colors.textSecondary
                }
                maxLength={100}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={event => {
                  submitSearch(event.nativeEvent.text)
                }}
              />

              <View style={styles.buttonRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    submitSearch(search)
                  }}
                  style={[
                    styles.button,
                    styles.flexButton,
                  ]}
                >
                  <Text style={styles.buttonText}>
                    Wyszukaj
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    Keyboard.dismiss()
                    setCameraOpen(true)
                  }}
                  style={[
                    styles.secondaryButton,
                    styles.flexButton,
                  ]}
                >
                  <Text style={styles.secondaryText}>
                    Skanuj
                  </Text>
                </Pressable>
              </View>

              <View style={styles.filters}>
                {filters.map(filter => {
                  const selected =
                    query.status ===
                    filter.value

                  return (
                    <Pressable
                      key={
                        filter.value ?? 'all'
                      }
                      accessibilityRole="button"
                      accessibilityState={{
                        selected,
                      }}
                      onPress={() => {
                        setSearch(
                          query.search ?? '',
                        )

                        loadPage({
                          search: query.search,
                          warehouseId:
                            query.warehouseId,
                          status: filter.value,
                          page: 1,
                        })
                      }}
                      style={[
                        styles.filterButton,
                        selected &&
                          styles.filterSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          selected &&
                            styles.filterSelectedText,
                        ]}
                      >
                        {filter.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={resetSearch}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryText}>
                  Wyczyść wyszukiwanie
                </Text>
              </Pressable>
            </>
          )}

          {!!inputError && (
            <Text
              accessibilityLiveRegion="polite"
              style={styles.errorText}
            >
              {inputError}
            </Text>
          )}
        </View>
      )}

      {view.status === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator
            color={colors.primary}
            size="large"
          />

          <Text style={styles.description}>
            Pobieranie zamówień...
          </Text>
        </View>
      ) : view.status === 'error' ? (
        <View style={styles.card}>
          <Text
            accessibilityLiveRegion="polite"
            style={styles.errorText}
          >
            {view.message}
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setView({
                status: 'loading',
                orderId: view.orderId,
              })
            }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Spróbuj ponownie
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={returnToList}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Wróć do listy
            </Text>
          </Pressable>
        </View>
      ) : view.status === 'details' ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={returnToList}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              ‹ Wróć do listy zamówień
            </Text>
          </Pressable>

          <OrderDetails
            details={view.details}
            progress={view.progress}
            onNextOrder={openNextOrder}
            onPickItem={line => {
              setCameraOpen(false)

              setView({
                status: 'pick-item',
                details: view.details,
                line,
              })
            }}
            onRefresh={() => {
              setView({
                status: 'loading',
                orderId: view.details.order.id,
              })
            }}
          />
        </>
      ) : result && (
        <>
          <Text style={styles.title}>
            Lista zamówień
          </Text>

          <Text style={styles.description}>
            Znaleziono: {result.totalCount}
          </Text>

          {result.items.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.title}>
                Brak zamówień
              </Text>

              <Text style={styles.description}>
                Nie znaleziono zamówień
                spełniających wybrane kryteria.
              </Text>
            </View>
          ) : (
            result.items.map(order => (
              <OrderCard
                key={order.id}
                order={order}
                onPress={() => {
                  Keyboard.dismiss()
                  setCameraOpen(false)

                  setView({
                    status: 'loading',
                    orderId: order.id,
                  })
                }}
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
                disabled={
                  currentPage >= totalPages
                }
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
            onPress={() => {
              loadPage({ ...query })
            }}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Odśwież listę zamówień
            </Text>
          </Pressable>
        </>
      )}

      <Text style={styles.footer}>
        Warehouse Management System
        {' • '}
        Kompletacja zamówień
      </Text>
    </ScrollView>
  )
}

// Opisuję dane przekazywane do widoku kompletacji zamówień.
type OrderCardProps = {
  order: WarehouseOrder
  onPress: () => void
}

// Obsługuję zamówienie.
function OrderCard({
  order,
  onPress,
}: OrderCardProps) {
  const status =
    getWarehouseOrderStatus(
      order.status,
    )

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        `Zamówienie ${order.number}`
      }
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.flexButton}>
          <Text style={styles.orderNumber}>
            {order.number}
          </Text>

          <Text style={styles.description}>
            Zamówienie magazynowe
          </Text>
        </View>

        <Text style={styles.chevron}>
          ›
        </Text>
      </View>

      <View
        style={[
          styles.statusBox,
          {
            backgroundColor:
              status.backgroundColor,
          },
        ]}
      >
        <Text
          style={[
            styles.statusText,
            { color: status.color },
          ]}
        >
          {status.label}
        </Text>
      </View>

      <View style={styles.divider} />

      <Text style={styles.label}>
        Magazyn
      </Text>

      <Text style={styles.value}>
        {order.warehouseCode}
      </Text>

      <Text style={styles.label}>
        Klient
      </Text>

      <Text style={styles.value}>
        {order.customerName ?? 'Nie podano'}
      </Text>

      <Text style={styles.label}>
        Data utworzenia
      </Text>

      <Text style={styles.value}>
        {parseUtcDate(
          order.createdAtUtc,
        ).toLocaleString('pl-PL')}
      </Text>
    </Pressable>
  )
}

// Opisuję dane przekazywane do widoku kompletacji zamówień.
type OrderDetailsProps = {
  details: WarehouseOrderDetails
  progress: PickingProgress
  onRefresh: () => void
  onNextOrder: () => void
  onPickItem: (
    line: PickingItemProgress,
  ) => void
}

// Obsługuję zamówienie.
function OrderDetails({
  details,
  progress,
  onRefresh,
  onNextOrder,
  onPickItem,
}: OrderDetailsProps) {
  const { order, picks } = details

  const status =
    getWarehouseOrderStatus(
      order.status,
    )

  const sortedPicks = [...picks].sort(
    (first, second) =>
      second.id - first.id,
  )

  const [showHistory, setShowHistory] =
    useState(false)

  if (
    order.status === 'Completed' ||
    order.status === 'Shipped'
  ) {
    return (
      <>
        <PickingCompletionPanel
          details={details}
          onNextOrder={onNextOrder}
          onRefresh={onRefresh}
        />

        <View style={styles.card}>
          <Text style={styles.title}>
            Historia kompletacji
          </Text>

          <Text style={styles.description}>
            Liczba operacji: {picks.length}
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setShowHistory(previous =>
                !previous,
              )
            }}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              {showHistory
                ? 'Ukryj historię'
                : 'Pokaż ostatnie pobrania'}
            </Text>
          </Pressable>

          {showHistory &&
            sortedPicks.slice(0, 20).map(pick => (
              <View
                key={pick.id}
                style={styles.itemCard}
              >
                <Text style={styles.productCode}>
                  {pick.productCode}
                </Text>

                <Text style={styles.description}>
                  Paleta: {pick.logisticUnitCode}
                </Text>

                <Text style={styles.description}>
                  Lokalizacja: {
                    pick.sourceLocationCode
                  }
                </Text>

                <Text style={styles.description}>
                  Partia: {
                    pick.batchNumber ?? 'Brak'
                  }
                </Text>

                <View style={styles.quantityRow}>
                  <Text style={styles.label}>
                    Pobrano
                  </Text>

                  <Text style={styles.value}>
                    {formatQuantity(pick.quantity)}
                  </Text>
                </View>

                <Text style={styles.description}>
                  {parseUtcDate(
                    pick.pickedAtUtc,
                  ).toLocaleString('pl-PL')}
                </Text>
              </View>
            ))}

          {showHistory &&
            picks.length > 20 && (
              <Text style={styles.description}>
                Wyświetlono 20 ostatnich operacji.
                Podsumowanie uwzględnia wszystkie
                pobrania.
              </Text>
            )}
        </View>
      </>
    )
  }

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.orderNumber}>
          {order.number}
        </Text>

        <View
          style={[
            styles.statusBox,
            {
              backgroundColor:
                status.backgroundColor,
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              { color: status.color },
            ]}
          >
            {status.label}
          </Text>
        </View>

        <View style={styles.divider} />

        <Text style={styles.label}>
          Magazyn
        </Text>

        <Text style={styles.value}>
          {order.warehouseCode}
        </Text>

        <Text style={styles.label}>
          Klient
        </Text>

        <Text style={styles.value}>
          {order.customerName ?? 'Nie podano'}
        </Text>

        <Text style={styles.label}>
          Data zwolnienia do kompletacji
        </Text>

        <Text style={styles.value}>
          {order.releasedAtUtc
            ? parseUtcDate(
                order.releasedAtUtc,
              ).toLocaleString('pl-PL')
            : 'Jeszcze nie zwolniono'}
        </Text>

        <Text style={styles.label}>
          Data zakończenia kompletacji
        </Text>

        <Text style={styles.value}>
          {order.completedAtUtc
            ? parseUtcDate(
                order.completedAtUtc,
              ).toLocaleString('pl-PL')
            : 'Jeszcze nie zakończono'}
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={onRefresh}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            Odśwież zamówienie
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>
          Postęp kompletacji
        </Text>

        <View style={styles.progressHeader}>
          <View style={styles.flexButton}>
            <Text style={styles.progressValue}>
              {progress.completedItems}
              /
              {progress.totalItems}
            </Text>

            <Text style={styles.description}>
              Ukończone pozycje
            </Text>
          </View>

          <Text style={styles.percentage}>
            {progress.percentage}%
          </Text>
        </View>

        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: progress.percentage,
          }}
          style={styles.progressTrack}
        >
          <View
            style={[
              styles.progressFill,
              progress.isCompleted &&
                styles.progressCompleted,
              {
                width:
                  `${progress.percentage}%`,
              },
            ]}
          />
        </View>

        <Text style={styles.description}>
          Pozostało pozycji: {
            progress.remainingItems
          }
        </Text>

        <Text style={styles.description}>
          Operacje pobrania: {
            picks.length
          }
        </Text>

        {progress.isCompleted && (
          <Text style={styles.successText}>
            ✓ Wszystkie pozycje skompletowane
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>
          Pozycje zamówienia
        </Text>

        {progress.items.length === 0 ? (
          <Text style={styles.description}>
            Dokument nie zawiera pozycji.
          </Text>
        ) : (
          progress.items.map(line => (
            <View
              key={line.item.id}
              style={[
                styles.itemCard,
                line.isCompleted &&
                  styles.itemCompleted,
              ]}
            >
              <Text style={styles.productCode}>
                {line.item.productCode}
              </Text>

              <Text style={styles.value}>
                {line.item.productName}
              </Text>

              <Text style={styles.description}>
                Wymagana partia: {
                  line.item.batchNumber ??
                    'Dowolna'
                }
              </Text>

              <View style={styles.divider} />

              <View style={styles.quantityRow}>
                <Text style={styles.label}>
                  Zamówiono
                </Text>

                <Text style={styles.value}>
                  {formatQuantity(
                    line.quantityRequested,
                  )}
                </Text>
              </View>

              <View style={styles.quantityRow}>
                <Text style={styles.label}>
                  Pobrano
                </Text>

                <Text style={styles.value}>
                  {formatQuantity(
                    line.quantityPicked,
                  )}
                </Text>
              </View>

              <View style={styles.quantityRow}>
                <Text style={styles.label}>
                  Pozostało
                </Text>

                <Text
                  style={[
                    styles.remainingQuantity,
                    line.isCompleted &&
                      styles.successText,
                  ]}
                >
                  {formatQuantity(
                    line.quantityRemaining,
                  )}
                </Text>
              </View>

              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityValue={{
                  min: 0,
                  max: 100,
                  now: line.percentage,
                }}
                style={styles.progressTrack}
              >
                <View
                  style={[
                    styles.progressFill,
                    line.isCompleted &&
                      styles.progressCompleted,
                    {
                      width:
                        `${line.percentage}%`,
                    },
                  ]}
                />
              </View>

              <Text
                style={
                  line.isCompleted
                    ? styles.successText
                    : styles.description
                }
              >
                {line.isCompleted
                  ? '✓ Skompletowano'
                  : 'Oczekuje na pobranie'}
              </Text>

              {order.status === 'Released' &&
                !line.isCompleted &&
                line.quantityRemaining > 0 && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      onPickItem(line)
                    }}
                    style={styles.button}
                  >
                    <Text style={styles.buttonText}>
                      Pobierz produkt
                    </Text>
                  </Pressable>
                )}
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>
          Historia pobrań
        </Text>

        <Text style={styles.description}>
          Liczba operacji: {picks.length}
        </Text>

        {picks.length === 0 ? (
          <Text style={styles.description}>
            Nie wykonano jeszcze żadnego
            pobrania towaru.
          </Text>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setShowHistory(
                  previous => !previous,
                )
              }}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                {showHistory
                  ? 'Ukryj historię'
                  : 'Pokaż ostatnie pobrania'}
              </Text>
            </Pressable>

            {showHistory &&
              sortedPicks.slice(0, 20).map(pick => (
                <View
                  key={pick.id}
                  style={styles.itemCard}
                >
                  <Text style={styles.productCode}>
                    {pick.productCode}
                  </Text>

                  <Text style={styles.description}>
                    Paleta: {
                      pick.logisticUnitCode
                    }
                  </Text>

                  <Text style={styles.description}>
                    Lokalizacja: {
                      pick.sourceLocationCode
                    }
                  </Text>

                  <Text style={styles.description}>
                    Partia: {
                      pick.batchNumber ?? 'Brak'
                    }
                  </Text>

                  <View style={styles.quantityRow}>
                    <Text style={styles.label}>
                      Pobrano
                    </Text>

                    <Text style={styles.value}>
                      {formatQuantity(
                        pick.quantity,
                      )}
                    </Text>
                  </View>

                  <Text style={styles.description}>
                    {parseUtcDate(
                      pick.pickedAtUtc,
                    ).toLocaleString('pl-PL')}
                  </Text>
                </View>
              ))}

            {showHistory &&
              picks.length > 20 && (
                <Text style={styles.description}>
                  Wyświetlono 20 ostatnich
                  operacji. Postęp uwzględnia
                  wszystkie pobrania.
                </Text>
              )}
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>
          Realizacja zamówienia
        </Text>

        <Text style={styles.description}>
          {order.status === 'Released'
            ? progress.isCompleted
              ? 'Wszystkie produkty zostały pobrane. ' +
                'Zamówienie oczekuje na zakończenie.'
              : 'Zamówienie jest dostępne ' +
                'do kompletacji.'
            : 'Aktualny status zamówienia ' +
              'nie pozwala na pobieranie towaru.'}
        </Text>
      </View>
    </>
  )
}
