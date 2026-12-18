import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'

import { ApiError } from '../api/apiError'

import { getProducts } from '../api/productsApi'

import {
  getActiveProductBatches,
} from '../api/productBatchesApi'

import {
  addGoodsReceiptItem,
} from '../api/goodsReceiptsApi'

import BarcodeScanner from './BarcodeScanner'

import type { Product } from '../types/products'
import type { ProductBatch } from '../types/productBatches'
import type { PagedResult } from '../types/common'
import type { ScanResult } from '../types/scanner'

import type {
  GoodsReceiptDetails,
  GoodsReceiptItem,
} from '../types/goodsReceipts'

import {
  normalizeBarcode,
  validateBarcode,
  isSameEan,
} from '../utils/barcodeValidation'

import {
  parseQuantity,
} from '../utils/quantityValidation'

import { colors } from '../theme/colors'

import { useBackInterceptor } from '../navigation/backInterceptor'

import { styles }
  from '../styles/GoodsReceiptItemForm.styles'

type Props = {
  token: string
  details: GoodsReceiptDetails
  onAdded: (item: GoodsReceiptItem) => void
  onCancel: () => void
  onSessionInvalid: () => void
}

// Z którego pola uruchomiłem aparat: produktu, partii, albo aparat jest zamknięty.
type CameraMode =
  | 'product'
  | 'batch'
  | null

const PAGE_SIZE = 20

// Formularz dodawania pozycji do przyjęcia: produkt, partia i ilość.
export default function GoodsReceiptItemForm({
  token,
  details,
  onAdded,
  onCancel,
  onSessionInvalid,
}: Props) {
  const { receipt, items } = details

  const [search, setSearch] = useState('')
  const [activeSearch, setActiveSearch] =
    useState('')

  const [products, setProducts] =
    useState<PagedResult<Product> | null>(null)

  const [selectedProduct, setSelectedProduct] =
    useState<Product | null>(null)

  const [batches, setBatches] =
    useState<ProductBatch[]>([])

  // undefined oznacza brak wyboru, a null świadomie wybraną opcję "Bez partii".
  const [batchId, setBatchId] =
    useState<number | null | undefined>(
      undefined,
    )

  const [batchSearch, setBatchSearch] =
    useState('')

  const [quantity, setQuantity] =
    useState('')

  const [cameraMode, setCameraMode] =
    useState<CameraMode>(null)

  const [busy, setBusy] =
    useState(false)

  // Po niepewnym zapisie blokuję formularz, żeby nie dodać pozycji drugi raz.
  const [saveUncertain, setSaveUncertain] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  // Jedno wspólne żądanie dla wyszukiwania, pobierania partii i zapisu.
  const requestRef =
    useRef<AbortController | null>(null)

  // Nie wypuszczam z formularza przyciskiem wstecz, dopóki trwa operacja.
  useBackInterceptor(true, () => {
    if (!busy) {
      onCancel()
    }
  })

  // Anuluję trwające żądanie przy zamknięciu formularza.
  useEffect(() => {
    return () => {
      requestRef.current?.abort()
      requestRef.current = null
    }
  }, [])

  // Każde żądanie puszczam tędy: pilnuję blokady, anulowania i tłumaczę błędy API.
  // Przy zapisie (saving) nieznany wynik traktuję jako niepewny i blokuję ponowienie.
  async function runRequest(
    operation: (
      signal: AbortSignal,
    ) => Promise<void>,
    saving = false,
  ) {
    if (requestRef.current || saveUncertain) {
      return
    }

    const controller = new AbortController()

    requestRef.current = controller
    setBusy(true)
    setErrorMessage('')

    try {
      await operation(controller.signal)
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      if (error instanceof ApiError) {
        // Sesja wygasła albo trzeba zmienić hasło, więc oddaję sterowanie wyżej.
        if (
          error.status === 401 ||
          (
            error.status === 403 &&
            error.code ===
              'PASSWORD_CHANGE_REQUIRED'
          )
        ) {
          onSessionInvalid()
          return
        }

        if (error.kind === 'configuration') {
          setErrorMessage(error.message)
          return
        }

        if (error.status === 403) {
          setErrorMessage(
            'Brak uprawnień do tej operacji.',
          )
          return
        }

        if (saving && error.status === 409) {
          setErrorMessage(
            'Konflikt zapisu. Wróć do szczegółów ' +
              'i sprawdź aktualne pozycje dokumentu.',
          )
          setSaveUncertain(true)
          return
        }

        if (saving && error.status === 400) {
          setErrorMessage(
            'Serwer odrzucił pozycję. Sprawdź ' +
              'produkt, partię, ilość i status przyjęcia.',
          )
          return
        }
      }

      if (saving) {
        setSaveUncertain(true)

        setErrorMessage(
          'Nie udało się potwierdzić zapisu. ' +
            'Pozycja mogła zostać zapisana. ' +
            'Wróć do dokumentu i sprawdź jego zawartość.',
        )

        return
      }

      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Nie udało się pobrać danych.',
      )
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setBusy(false)
      }
    }
  }

  // Czyszczę wybrany produkt razem z partią i ilością.
  function resetProduct() {
    setSelectedProduct(null)
    setBatches([])
    setBatchId(undefined)
    setBatchSearch('')
    setQuantity('')
  }

  // Pobieram aktywne partie produktu; bez partii od razu zaznaczam "Bez partii".
  async function loadSelectedProduct(
    product: Product,
    signal: AbortSignal,
  ) {
    const response =
      await getActiveProductBatches(
        token,
        product.id,
        signal,
      )

    if (signal.aborted) {
      return
    }

    setSelectedProduct(product)
    setBatches(response)
    setBatchId(
      response.length === 0
        ? null
        : undefined,
    )
    setBatchSearch('')
    setQuantity('')
  }

  // Szukam aktywnych produktów po kodzie, nazwie lub EAN, ze stronicowaniem.
  function searchProducts(
    value: string,
    page = 1,
    scanned = false,
  ) {
    if (requestRef.current || saveUncertain) {
      return
    }

    const code = normalizeBarcode(value)
    const error = code
      ? validateBarcode(code)
      : null

    if (error || code.length > 100) {
      setErrorMessage(
        error ?? 'Maksymalnie 100 znaków.',
      )
      return
    }

    Keyboard.dismiss()

    setSearch(code)
    setActiveSearch(code)
    setProducts(null)
    resetProduct()

    void runRequest(async signal => {
      const response = await getProducts(
        token,
        {
          search: code,
          page,
          pageSize: PAGE_SIZE,
          isActive: true,
          sortBy: 'code',
        },
        signal,
      )

      if (signal.aborted) {
        return
      }

      setProducts(response)

      // Po skanie z jednym dokładnym trafieniem od razu wybieram ten produkt.
      if (
        scanned &&
        response.totalCount === 1 &&
        response.items.length === 1
      ) {
        const product = response.items[0]

        if (
          product.isActive &&
          (
            product.code.toUpperCase() ===
              code.toUpperCase() ||
            isSameEan(product.ean, code)
          )
        ) {
          await loadSelectedProduct(
            product,
            signal,
          )
        }
      }
    })
  }

  // Nieaktywnego produktu nie wybieram, dla aktywnego dociągam partie.
  function selectProduct(product: Product) {
    if (!product.isActive) {
      setErrorMessage(
        'Produkt jest nieaktywny.',
      )
      return
    }

    void runRequest(signal =>
      loadSelectedProduct(product, signal),
    )
  }

  // Szukam partii po dokładnym numerze; wybieram ją tylko przy jednym trafieniu.
  function findBatch(value: string) {
    const code = normalizeBarcode(value)

    setBatchSearch(code)
    setBatchId(undefined)

    const validationError =
      validateBarcode(code)

    if (validationError) {
      setErrorMessage(validationError)
      return
    }

    const matches = batches.filter(
      batch =>
        batch.batchNumber.toUpperCase() ===
          code.toUpperCase(),
    )

    if (matches.length === 1) {
      setBatchId(matches[0].id)
      setErrorMessage('')
      return
    }

    setErrorMessage(
      matches.length === 0
        ? 'Nie znaleziono aktywnej partii tego produktu.'
        : 'Znaleziono kilka partii. Wybierz właściwą.',
    )
  }

  // Zamykam aparat i kieruję kod do wyszukiwania produktu albo partii.
  function handleScan(scan: ScanResult) {
    const mode = cameraMode

    setCameraMode(null)

    if (mode === 'product') {
      searchProducts(scan.code, 1, true)
    } else if (mode === 'batch') {
      findBatch(scan.code)
    }
  }

  // Sprawdzam status dokumentu, produkt, partię i ilość, a dopiero potem zapisuję pozycję.
  function submit() {
    if (
      requestRef.current ||
      saveUncertain ||
      cameraMode !== null
    ) {
      return
    }

    if (receipt.status !== 'Draft') {
      setErrorMessage(
        'Pozycje można dodawać tylko do dokumentu roboczego.',
      )
      return
    }

    if (!selectedProduct) {
      setErrorMessage('Wybierz produkt.')
      return
    }

    if (batchId === undefined) {
      setErrorMessage(
        'Wybierz partię lub opcję Bez partii.',
      )
      return
    }

    // Upewniam się, że wybrana partia należy do produktu i jest aktywna.
    if (
      batchId !== null &&
      !batches.some(batch =>
        batch.id === batchId &&
        batch.productId === selectedProduct.id &&
        batch.isActive,
      )
    ) {
      setErrorMessage(
        'Wybrana partia jest nieprawidłowa.',
      )
      return
    }

    const amount = parseQuantity(quantity)

    if (amount === null) {
      setErrorMessage(
        'Podaj dodatnią ilość, maksymalnie ' +
          'z trzema miejscami po przecinku.',
      )
      return
    }

    // Nie dopuszczam drugiej pozycji z tym samym produktem i partią.
    const duplicate = items.some(item =>
      item.productId === selectedProduct.id &&
      item.productBatchId === batchId,
    )

    if (duplicate) {
      setErrorMessage(
        'Ten produkt z wybraną partią ' +
          'znajduje się już w dokumencie.',
      )
      return
    }

    Keyboard.dismiss()

    void runRequest(async signal => {
      const item = await addGoodsReceiptItem(
        token,
        receipt.id,
        {
          productId: selectedProduct.id,
          productBatchId: batchId,
          quantity: amount,
        },
        signal,
      )

      if (!signal.aborted) {
        onAdded(item)
      }
    }, true)
  }

  const locked = busy || saveUncertain
  const batchSearchDisabled = locked || !batchSearch.trim()

  // Zapis odblokowuję dopiero przy wybranym produkcie, partii i poprawnej ilości.
  const canSubmit =
    !locked &&
    cameraMode === null &&
    selectedProduct !== null &&
    batchId !== undefined &&
    parseQuantity(quantity) !== null &&
    receipt.status === 'Draft'

  // Wyliczam podpowiedź, czego jeszcze brakuje do dodania pozycji.
  let submitHint = ''

  if (
    !locked &&
    cameraMode === null &&
    receipt.status === 'Draft'
  ) {
    if (selectedProduct === null) {
      submitHint =
        'Wybierz produkt, aby dodać pozycję.'
    } else if (batchId === undefined) {
      submitHint =
        'Wybierz partię lub opcję Bez partii. ' +
        'Wpisany numer partii zatwierdź ' +
        'klawiszem Enter lub przyciskiem Wyszukaj.'
    } else if (!quantity.trim()) {
      submitHint = 'Wprowadź ilość przyjmowaną.'
    } else if (parseQuantity(quantity) === null) {
      submitHint =
        'Ilość musi być większa od zera ' +
        'i mieć maksymalnie trzy miejsca ' +
        'po przecinku.'
    }
  }

  const totalPages = products
    ? Math.ceil(
        products.totalCount /
          products.pageSize,
      )
    : 0

  const currentPage = products?.page ?? 1

  // Zawężam listę partii do tych, które zawierają wpisany fragment numeru.
  const visibleBatches = batches.filter(
    batch =>
      batch.batchNumber.toUpperCase().includes(
        batchSearch.trim().toUpperCase(),
      ),
  )

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        Dodaj produkt
      </Text>

      <Text style={styles.description}>
        Dokument: {receipt.number}
      </Text>

      <Text style={styles.description}>
        Magazyn: {receipt.warehouseCode}
      </Text>

      {cameraMode !== null ? (
        <BarcodeScanner
          onScan={handleScan}
          onCancel={() => setCameraMode(null)}
        />
      ) : (
        <>
          {!selectedProduct ? (
            <>
              <Text style={styles.label}>
                Produkt
              </Text>

              <TextInput
                accessibilityLabel="Kod, nazwa lub EAN produktu"
                style={styles.input}
                value={search}
                onChangeText={setSearch}
                editable={!locked}
                placeholder="Kod, nazwa lub EAN"
                placeholderTextColor={
                  colors.textSecondary
                }
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                maxLength={100}
                onSubmitEditing={event => {
                  searchProducts(
                    event.nativeEvent.text,
                  )
                }}
              />

              <View style={styles.buttonRow}>
                <Pressable
                  accessibilityRole="button"
                  disabled={locked}
                  onPress={() => {
                    searchProducts(search)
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
                    Keyboard.dismiss()
                    setCameraMode('product')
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

              {products && (
                <>
                  <Text style={styles.description}>
                    Wyniki: {products.totalCount}
                  </Text>

                  {products.items.length === 0 && (
                    <Text style={styles.description}>
                      Nie znaleziono aktywnych produktów.
                    </Text>
                  )}

                  {products.items.map(product => (
                    <Pressable
                      key={product.id}
                      accessibilityRole="button"
                      disabled={locked}
                      onPress={() => {
                        selectProduct(product)
                      }}
                      style={styles.option}
                    >
                      <Text style={styles.optionCode}>
                        {product.code}
                      </Text>

                      <Text style={styles.value}>
                        {product.name}
                      </Text>

                      <Text style={styles.description}>
                        EAN: {product.ean ?? 'Brak'}
                      </Text>

                      <Text style={styles.description}>
                        Jednostka: {product.unitOfMeasureSymbol}
                      </Text>
                    </Pressable>
                  ))}

                  {totalPages > 1 && (
                    <View style={styles.buttonRow}>
                      <Pressable
                        accessibilityRole="button"
                        disabled={
                          locked || currentPage <= 1
                        }
                        onPress={() => {
                          searchProducts(
                            activeSearch,
                            currentPage - 1,
                          )
                        }}
                        style={[
                          styles.secondaryButton,
                          styles.flexButton,
                          (locked || currentPage <= 1) &&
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
                          locked || currentPage >= totalPages
                        }
                        onPress={() => {
                          searchProducts(
                            activeSearch,
                            currentPage + 1,
                          )
                        }}
                        style={[
                          styles.secondaryButton,
                          styles.flexButton,
                          (
                            locked ||
                            currentPage >= totalPages
                          ) && styles.disabled,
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
            </>
          ) : (
            <>
              <View style={styles.selectedProduct}>
                <Text style={styles.success}>
                  ✓ Wybrany produkt
                </Text>

                <Text style={styles.optionCode}>
                  {selectedProduct.code}
                </Text>

                <Text style={styles.value}>
                  {selectedProduct.name}
                </Text>

                <Text style={styles.description}>
                  EAN: {selectedProduct.ean ?? 'Brak'}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  disabled={locked}
                  onPress={() => {
                    resetProduct()
                    setErrorMessage('')
                  }}
                  style={[
                    styles.secondaryButton,
                    locked && styles.disabled,
                  ]}
                >
                  <Text style={styles.secondaryText}>
                    Zmień produkt
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.label}>
                Partia produktu
              </Text>

              <Pressable
                accessibilityRole="radio"
                accessibilityState={{
                  checked: batchId === null,
                }}
                disabled={locked}
                onPress={() => {
                  setBatchId(null)
                  setBatchSearch('')
                  setErrorMessage('')
                }}
                style={[
                  styles.option,
                  batchId === null &&
                    styles.selectedOption,
                ]}
              >
                <Text style={styles.value}>
                  {batchId === null ? '✓ ' : ''}
                  Bez partii
                </Text>
              </Pressable>

              {batches.length === 0 ? (
                <Text style={styles.description}>
                  Produkt nie posiada aktywnych partii.
                </Text>
              ) : (
                <>
                  <TextInput
                    accessibilityLabel="Numer partii"
                    style={styles.input}
                    value={batchSearch}
                    onChangeText={value => {
                      setBatchSearch(value)
                      setBatchId(undefined)
                      setErrorMessage('')
                    }}
                    editable={!locked}
                    placeholder="Numer partii"
                    placeholderTextColor={
                      colors.textSecondary
                    }
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={100}
                    returnKeyType="search"
                    onSubmitEditing={event => {
                      findBatch(
                        event.nativeEvent.text,
                      )
                    }}
                  />

                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{
                      disabled: batchSearchDisabled,
                    }}
                    disabled={batchSearchDisabled}
                    onPress={() => {
                      Keyboard.dismiss()
                      findBatch(batchSearch)
                    }}
                    style={[
                      styles.secondaryButton,
                      batchSearchDisabled && styles.disabled,
                    ]}
                  >
                    <Text style={styles.secondaryText}>
                      Wyszukaj numer partii
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    disabled={locked}
                    onPress={() => {
                      Keyboard.dismiss()
                      setCameraMode('batch')
                    }}
                    style={[
                      styles.secondaryButton,
                      locked && styles.disabled,
                    ]}
                  >
                    <Text style={styles.secondaryText}>
                      Skanuj numer partii
                    </Text>
                  </Pressable>

                  {visibleBatches.length === 0 && (
                    <Text style={styles.description}>
                      Brak pasujących partii.
                    </Text>
                  )}

                  {visibleBatches.map(batch => (
                    <Pressable
                      key={batch.id}
                      accessibilityRole="radio"
                      accessibilityState={{
                        checked: batchId === batch.id,
                      }}
                      disabled={locked}
                      onPress={() => {
                        setBatchId(batch.id)
                        setErrorMessage('')
                      }}
                      style={[
                        styles.option,
                        batchId === batch.id &&
                          styles.selectedOption,
                      ]}
                    >
                      <Text style={styles.optionCode}>
                        {batchId === batch.id ? '✓ ' : ''}
                        {batch.batchNumber}
                      </Text>

                      <Text style={styles.description}>
                        Produkcja: {
                          batch.productionDate ?? 'Brak'
                        }
                      </Text>

                      <Text style={styles.description}>
                        Ważność: {
                          batch.expirationDate ?? 'Brak'
                        }
                      </Text>
                    </Pressable>
                  ))}
                </>
              )}

              <Text style={styles.label}>
                Ilość przyjmowana *
              </Text>

              <View style={styles.quantityRow}>
                <TextInput
                  accessibilityLabel="Ilość przyjmowana"
                  style={[
                    styles.input,
                    styles.quantityInput,
                  ]}
                  value={quantity}
                  onChangeText={value => {
                    setQuantity(value)
                    setErrorMessage('')
                  }}
                  editable={!locked}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={
                    colors.textSecondary
                  }
                  maxLength={13}
                />

                <Text style={styles.unit}>
                  {selectedProduct.unitOfMeasureSymbol}
                </Text>
              </View>

              <Text style={styles.description}>
                Maksymalnie trzy miejsca po przecinku.
              </Text>
            </>
          )}
        </>
      )}

      {busy && (
        <View style={styles.loading}>
          <ActivityIndicator
            color={colors.primary}
          />

          <Text style={styles.description}>
            Przetwarzanie danych...
          </Text>
        </View>
      )}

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

      {!!submitHint && !errorMessage && (
        <Text
          accessibilityLiveRegion="polite"
          style={styles.submitHint}
        >
          {submitHint}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        disabled={!canSubmit}
        onPress={submit}
        style={[
          styles.button,
          !canSubmit && styles.disabled,
        ]}
      >
        <Text style={styles.buttonText}>
          Dodaj pozycję
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={onCancel}
        style={[
          styles.secondaryButton,
          busy && styles.disabled,
        ]}
      >
        <Text style={styles.secondaryText}>
          {saveUncertain
            ? 'Wróć i sprawdź dokument'
            : 'Anuluj'}
        </Text>
      </Pressable>

      <Text style={styles.footer}>
        Dodanie pozycji do dokumentu roboczego
        nie zwiększa jeszcze stanu magazynowego.
      </Text>
    </View>
  )
}
