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
  getGoodsReceipts,
  getGoodsReceiptDetails,
} from '../api/goodsReceiptsApi'

import BarcodeScanner
  from '../components/BarcodeScanner'

import GoodsReceiptCard
  from '../components/GoodsReceiptCard'

import GoodsReceiptCreateForm
  from '../components/GoodsReceiptCreateForm'

import GoodsReceiptItemForm
  from '../components/GoodsReceiptItemForm'

import GoodsReceiptConfirmPanel
  from '../components/GoodsReceiptConfirmPanel'

import type { PagedResult } from '../types/common'

import type {
  GoodsReceipt,
  GoodsReceiptDetails,
  GoodsReceiptListQuery,
} from '../types/goodsReceipts'

import {
  normalizeBarcode,
  validateBarcode,
} from '../utils/barcodeValidation'

import {
  getGoodsReceiptStatus,
} from '../utils/goodsReceiptStatus'

import { parseUtcDate } from '../utils/utcDate'

import {
  getLogisticUnitStatus,
} from '../utils/logisticUnitStatus'

import { useBackInterceptor } from '../navigation/backInterceptor'

import { styles }
  from '../styles/GoodsReceiptsScreen.styles'
import { colors } from '../theme/colors'

type Props = {
  token: string
  onSessionInvalid: () => void
}

// Parametry listy plus flaga, czy przy dokładnym trafieniu od razu otworzyć dokument.
type ListQuery = GoodsReceiptListQuery & {
  openExactMatch?: boolean
}

// Widoki ekranu przyjęć — przełączam się między nimi jak w prostej maszynie stanów.
type ReceiptView =
  | { status: 'loading'; receiptId?: number }
  | { status: 'list' }
  | { status: 'create' }
  | {
      status: 'add-item'
      details: GoodsReceiptDetails
    }
  | {
      status: 'confirm'
      details: GoodsReceiptDetails
    }
  | {
      status: 'details'
      details: GoodsReceiptDetails
    }
  | {
      status: 'error'
      message: string
      receiptId?: number
    }

// Filtry statusu; undefined oznacza u mnie „wszystkie”.
const statusFilters = [undefined, 'Draft', 'Received'] as const

// Ekran przyjęć towaru: lista, wyszukiwanie, szczegóły, dodawanie pozycji i zatwierdzanie.
export default function GoodsReceiptsScreen({
  token,
  onSessionInvalid,
}: Props) {
  const [search, setSearch] = useState('')
  const [cameraOpen, setCameraOpen] = useState(false)
  const [inputError, setInputError] = useState('')
  const [query, setQuery] = useState<ListQuery>({})

  const [result, setResult] =
    useState<PagedResult<GoodsReceipt> | null>(null)

  const [view, setView] = useState<ReceiptView>({
    status: 'loading',
  })

  // Trzymam aktualny callback w refie, żeby nie restartować ładowania po jego zmianie.
  const invalidSessionRef = useRef(onSessionInvalid)

  useEffect(() => {
    invalidSessionRef.current = onSessionInvalid
  }, [onSessionInvalid])

  // W stanie ładowania pobieram szczegóły przyjęcia albo stronę listy; przerywam przy zmianie.
  useEffect(() => {
    if (view.status !== 'loading') {
      return
    }

    const { receiptId } = view
    const controller = new AbortController()
    const { signal } = controller

    async function load() {
      try {
        if (receiptId !== undefined) {
          const details = await getGoodsReceiptDetails(
            token,
            receiptId,
            signal,
          )

          if (!signal.aborted) {
            setView({ status: 'details', details })
          }
          return
        }

        const { openExactMatch, ...parameters } = query
        const page = await getGoodsReceipts(
          token,
          parameters,
          signal,
        )

        if (signal.aborted) {
          return
        }

        setResult(page)

        // Gdy szukany numer pasuje dokładnie do jednego przyjęcia, od razu je otwieram.
        if (
          openExactMatch &&
          page.totalCount === 1 &&
          page.items.length === 1 &&
          page.items[0].number.toUpperCase() ===
            query.search?.toUpperCase()
        ) {
          setView({
            status: 'loading',
            receiptId: page.items[0].id,
          })
        } else {
          setView({ status: 'list' })
        }
      } catch (error) {
        if (signal.aborted) {
          return
        }

        let message = 'Nie udało się pobrać danych przyjęcia.'

        if (error instanceof ApiError) {
          if (
            error.status === 401 ||
            (
              error.status === 403 &&
              error.code === 'PASSWORD_CHANGE_REQUIRED'
            )
          ) {
            invalidSessionRef.current()
            return
          }

          if (error.status === 403) {
            message = 'Brak uprawnień do przeglądania przyjęć.'
          } else if (error.status === 404) {
            message = 'Nie znaleziono przyjęcia lub powiązanej palety.'
          } else {
            message = error.message
          }
        }

        setView({ status: 'error', message, receiptId })
      }
    }

    void load()

    return () => controller.abort()
  }, [token, query, view])

  function loadPage(nextQuery: ListQuery) {
    Keyboard.dismiss()
    setCameraOpen(false)
    setInputError('')
    setQuery(nextQuery)
    setResult(null)
    setView({ status: 'loading' })
  }

  function submitSearch(value: string) {
    const text = normalizeBarcode(value)
    const error = text ? validateBarcode(text) : null

    setCameraOpen(false)

    if (error || text.length > 100) {
      setInputError(
        error ?? 'Wyszukiwany tekst może mieć maksymalnie 100 znaków.',
      )
      return
    }

    setSearch(text)
    loadPage({
      search: text,
      status: query.status,
      openExactMatch: Boolean(text),
    })
  }

  function changePage(page: number) {
    loadPage({
      search: query.search,
      status: query.status,
      page,
    })
  }

  function openCreateForm() {
    Keyboard.dismiss()

    setCameraOpen(false)
    setInputError('')

    setView({ status: 'create' })
  }

  function handleReceiptCreated(
    receipt: GoodsReceipt,
  ) {
    setSearch(receipt.number)

    setQuery({
      search: receipt.number,
    })

    setResult(null)
    setInputError('')

    setView({
      status: 'loading',
      receiptId: receipt.id,
    })
  }

  function cancelCreateForm() {
    setSearch('')

    loadPage({})
  }

  function returnToList() {
    if (result) {
      setView({ status: 'list' })
    } else {
      setSearch('')
      loadPage({})
    }
  }

  useBackInterceptor(
    view.status === 'details',
    returnToList,
  )

  const currentPage = result?.page ?? 1
  const totalPages = result
    ? Math.ceil(result.totalCount / result.pageSize)
    : 0

  if (view.status === 'confirm') {
    const receiptId =
      view.details.receipt.id

    function reloadReceipt() {
      setResult(null)

      setView({
        status: 'loading',
        receiptId,
      })
    }

    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={
          styles.container
        }
        keyboardShouldPersistTaps="handled"
      >
        <GoodsReceiptConfirmPanel
          token={token}
          details={view.details}
          onConfirmed={reloadReceipt}
          onCancel={reloadReceipt}
          onSessionInvalid={onSessionInvalid}
        />
      </ScrollView>
    )
  }

  if (view.status === 'add-item') {
    const receiptId = view.details.receipt.id

    function reloadReceipt() {
      setResult(null)

      setView({
        status: 'loading',
        receiptId,
      })
    }

    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <GoodsReceiptItemForm
          token={token}
          details={view.details}
          onAdded={reloadReceipt}
          onCancel={reloadReceipt}
          onSessionInvalid={onSessionInvalid}
        />
      </ScrollView>
    )
  }

  if (view.status === 'create') {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <GoodsReceiptCreateForm
          token={token}
          onCreated={handleReceiptCreated}
          onCancel={cancelCreateForm}
          onSessionInvalid={onSessionInvalid}
        />
      </ScrollView>
    )
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable
        accessibilityRole="button"
        onPress={openCreateForm}
        style={styles.button}
      >
        <Text style={styles.buttonText}>
          + Nowe przyjęcie
        </Text>
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.title}>
          Wyszukaj przyjęcie
        </Text>

        <Text style={styles.description}>
          Wpisz numer dokumentu lub nazwę dostawcy
          albo zeskanuj numer przyjęcia.
        </Text>

        {cameraOpen ? (
          <BarcodeScanner
            onScan={scan => submitSearch(scan.code)}
            onCancel={() => setCameraOpen(false)}
          />
        ) : (
          <>
            <TextInput
              accessibilityLabel="Numer dokumentu lub dostawca"
              style={styles.input}
              placeholder="Numer dokumentu lub dostawca"
              placeholderTextColor={colors.textSecondary}
              value={search}
              onChangeText={value => {
                setSearch(value)
                setInputError('')
              }}
              maxLength={100}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              onSubmitEditing={event =>
                submitSearch(event.nativeEvent.text)
              }
            />

            {!!inputError && (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.errorText}
              >
                {inputError}
              </Text>
            )}

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => submitSearch(search)}
                style={[styles.button, styles.flexButton]}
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
                style={[styles.secondaryButton, styles.flexButton]}
              >
                <Text style={styles.secondaryText}>
                  Skanuj kod
                </Text>
              </Pressable>
            </View>

            <View style={styles.filters}>
              {statusFilters.map(status => {
                const selected = status === query.status

                return (
                  <Pressable
                    key={status ?? 'all'}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      loadPage({ search: query.search, status })
                    }}
                    style={[
                      styles.filterButton,
                      selected && styles.filterSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        selected && styles.filterSelectedText,
                      ]}
                    >
                      {status
                        ? getGoodsReceiptStatus(status).label
                        : 'Wszystkie'}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSearch('')
                loadPage({})
              }}
              style={styles.linkButton}
            >
              <Text style={styles.secondaryText}>
                Wyczyść wyszukiwanie i filtry
              </Text>
            </Pressable>
          </>
        )}
      </View>

      {view.status === 'details' && (
        <Pressable
          accessibilityRole="button"
          onPress={returnToList}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            ‹ Wróć do listy przyjęć
          </Text>
        </Pressable>
      )}

      {view.status === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator
            size="large"
            color={colors.primary}
          />
          <Text style={styles.description}>
            Pobieranie danych przyjęć...
          </Text>
        </View>
      ) : view.status === 'error' ? (
        <>
          <View style={styles.errorBox}>
            <Text
              accessibilityLiveRegion="polite"
              style={styles.errorText}
            >
              {view.message}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setView({ status: 'loading', receiptId: view.receiptId })
            }}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Spróbuj ponownie
            </Text>
          </Pressable>
        </>
      ) : view.status === 'details' ? (
        <ReceiptDetails
          details={view.details}
          onAddItem={() => {
            setCameraOpen(false)

            setView({
              status: 'add-item',
              details: view.details,
            })
          }}
          onConfirm={() => {
            setCameraOpen(false)

            setView({
              status: 'confirm',
              details: view.details,
            })
          }}
          onRefresh={() => {
            setResult(null)

            setView({
              status: 'loading',
              receiptId: view.details.receipt.id,
            })
          }}
        />
      ) : result && (
        <>
          <View style={styles.resultsHeader}>
            <Text style={styles.title}>
              {query.search ? 'Wyniki wyszukiwania' : 'Przyjęcia towaru'}
            </Text>
            <Text style={styles.description}>
              Znaleziono: {result.totalCount}
            </Text>
          </View>

          {result.items.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.title}>
                Brak wyników
              </Text>
              <Text style={styles.description}>
                Sprawdź numer dokumentu, nazwę dostawcy lub zmień filtr.
              </Text>
            </View>
          ) : (
            result.items.map(receipt => (
              <GoodsReceiptCard
                key={receipt.id}
                receipt={receipt}
                onPress={() => {
                  setView({ status: 'loading', receiptId: receipt.id })
                }}
              />
            ))
          )}

          {totalPages > 1 && (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                disabled={currentPage <= 1}
                onPress={() => changePage(currentPage - 1)}
                style={[
                  styles.pageButton,
                  currentPage <= 1 && styles.disabled,
                ]}
              >
                <Text style={styles.secondaryText}>
                  ‹ Wstecz
                </Text>
              </Pressable>

              <Text style={styles.description}>
                {currentPage} / {totalPages}
              </Text>

              <Pressable
                accessibilityRole="button"
                disabled={currentPage >= totalPages}
                onPress={() => changePage(currentPage + 1)}
                style={[
                  styles.pageButton,
                  currentPage >= totalPages && styles.disabled,
                ]}
              >
                <Text style={styles.secondaryText}>
                  Dalej ›
                </Text>
              </Pressable>
            </View>
          )}
        </>
      )}

      <Text style={styles.footer}>
        Dokumenty przyjęcia towaru.
        Utworzenie dokumentu roboczego
        nie zwiększa stanu magazynowego.
      </Text>
    </ScrollView>
  )
}

type DetailsProps = {
  details: GoodsReceiptDetails
  onRefresh: () => void
  onAddItem: () => void
  onConfirm: () => void
}

function ReceiptDetails({
  details,
  onRefresh,
  onAddItem,
  onConfirm,
}: DetailsProps) {
  const { receipt, items, logisticUnit } = details
  const status = getGoodsReceiptStatus(receipt.status)

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.detailNumber}>
          {receipt.number}
        </Text>

        <View
          style={[
            styles.status,
            { backgroundColor: status.backgroundColor },
          ]}
        >
          <Text style={[styles.statusText, { color: status.color }]}>
            {status.label}
          </Text>
        </View>

        <View style={styles.divider} />

        <Text style={styles.label}>Magazyn</Text>
        <Text style={styles.value}>{receipt.warehouseCode}</Text>

        <Text style={styles.label}>Dostawca</Text>
        <Text style={styles.value}>
          {receipt.supplierName ?? 'Nie podano dostawcy'}
        </Text>

        <Text style={styles.label}>Data utworzenia</Text>
        <Text style={styles.value}>
          {parseUtcDate(receipt.createdAtUtc).toLocaleString('pl-PL')}
        </Text>

        <Text style={styles.label}>Data przyjęcia</Text>
        <Text style={styles.value}>
          {receipt.receivedAtUtc
            ? parseUtcDate(receipt.receivedAtUtc).toLocaleString('pl-PL')
            : 'Jeszcze nie przyjęto'}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.label}>Wygenerowana paleta</Text>
        {logisticUnit ? (
          <>
            <Text selectable style={styles.palletCode}>
              {logisticUnit.code}
            </Text>
            <Text style={styles.value}>
              {getLogisticUnitStatus(logisticUnit.status).label}
            </Text>
            <Text style={styles.label}>Lokalizacja</Text>
            <Text style={styles.value}>
              {logisticUnit.storageLocationCode ?? 'Brak lokalizacji'}
            </Text>
          </>
        ) : (
          <Text style={styles.description}>
            Nie wygenerowano palety.
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={onRefresh}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            Odśwież dane przyjęcia
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Pozycje przyjęcia</Text>
        <Text style={styles.description}>
          Liczba pozycji: {items.length}
        </Text>

        {receipt.status === 'Draft' ? (
          <Pressable
            accessibilityRole="button"
            onPress={onAddItem}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              + Dodaj produkt
            </Text>
          </Pressable>
        ) : (
          <Text style={styles.description}>
            Dokument został przyjęty.
            Dodawanie pozycji jest niedostępne.
          </Text>
        )}

        {items.length === 0 ? (
          <Text style={styles.description}>
            Dokument nie zawiera pozycji.
          </Text>
        ) : (
          items.map(item => (
            <View key={item.id} style={styles.itemCard}>
              <Text style={styles.productCode}>
                {item.productCode}
              </Text>
              <Text style={styles.productName}>
                {item.productName}
              </Text>
              <Text style={styles.label}>Numer partii</Text>
              <Text style={styles.value}>
                {item.batchNumber ?? 'Brak partii'}
              </Text>
              <View style={styles.divider} />
              <View style={styles.quantityRow}>
                <Text style={styles.label}>Ilość</Text>
                <Text style={styles.quantity}>
                  {item.quantity.toLocaleString('pl-PL', {
                    maximumFractionDigits: 3,
                  })}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      {receipt.status === 'Draft' &&
        receipt.logisticUnitId === null && (
          <View style={styles.card}>
            <Text style={styles.title}>
              Zakończenie przyjęcia
            </Text>

            <Text style={styles.description}>
              Po sprawdzeniu wszystkich pozycji
              możesz potwierdzić przyjęcie towaru.
              System automatycznie utworzy paletę.
            </Text>

            {items.length === 0 && (
              <Text style={styles.errorText}>
                Dodaj co najmniej jeden produkt.
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                disabled: items.length === 0,
              }}
              disabled={items.length === 0}
              onPress={onConfirm}
              style={[
                styles.button,
                items.length === 0 &&
                  styles.disabled,
              ]}
            >
              <Text style={styles.buttonText}>
                Potwierdź przyjęcie
              </Text>
            </Pressable>
          </View>
        )}

      {receipt.status === 'Received' &&
        logisticUnit && (
          <View style={styles.card}>
            <Text style={styles.title}>
              Przyjęcie zakończone
            </Text>

            <Text
              style={[
                styles.statusText,
                { color: colors.success },
              ]}
            >
              ✓ Towar został przyjęty
            </Text>

            <Text style={styles.label}>
              Kod jednostki logistycznej
            </Text>

            <Text
              selectable
              style={styles.palletCode}
            >
              {logisticUnit.code}
            </Text>

            <Text style={styles.description}>
              {logisticUnit.status === 'Created'
                ? 'Paleta oczekuje na odłożenie ' +
                  'do lokalizacji magazynowej.'
                : 'Paleta została przekazana ' +
                  'do dalszego procesu magazynowego.'}
            </Text>
          </View>
        )}
    </>
  )
}
