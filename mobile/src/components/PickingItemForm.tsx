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

import { randomUUID } from 'expo-crypto'

import { ApiError } from '../api/apiError'

import {
  findLogisticUnitsByCode,
  getLogisticUnitDetails,
} from '../api/logisticUnitsApi'

import {
  getStorageLocation,
} from '../api/storageLocationsApi'

import { getProduct } from '../api/productsApi'

import {
  submitDurablePicking,
} from '../services/durablePickingService'

import BarcodeScanner from './BarcodeScanner'

import type {
  WarehouseOrder,
} from '../types/warehouseOrders'

import type {
  LogisticUnitDetails,
  LogisticUnitItem,
} from '../types/logisticUnits'

import type {
  StorageLocation,
} from '../types/storageLocations'

import type { Product } from '../types/products'

import type {
  PickingItemProgress,
  PickingOperation,
  CreatePickingRequest,
} from '../types/picking'

import type {
  ScanResult,
} from '../types/scanner'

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
  from '../styles/PickingItemForm.styles'

// Opisuję dane przekazywane do widoku kompletacji zamówień.
type Props = {
  token: string
  userId: string
  order: WarehouseOrder
  line: PickingItemProgress
  onPicked: (operation: PickingOperation) => void
  onCancel: () => void
  onRecoveryRequired: () => void
  onSessionInvalid: () => void
}

// Opisuję dane dotyczące kompletacji zamówień.
type CameraMode =
  | 'pallet'
  | 'product'
  | null

// Obsługuję widok kompletacji zamówień.
export default function PickingItemForm({
  token,
  userId,
  order,
  line,
  onPicked,
  onCancel,
  onRecoveryRequired,
  onSessionInvalid,
}: Props) {
  const [palletCode, setPalletCode] =
    useState('')

  const [productCode, setProductCode] =
    useState('')

  const [pallet, setPallet] =
    useState<LogisticUnitDetails | null>(null)

  const [location, setLocation] =
    useState<StorageLocation | null>(null)

  const [product, setProduct] =
    useState<Product | null>(null)

  const [productVerified, setProductVerified] =
    useState(false)

  const [selectedItem, setSelectedItem] =
    useState<LogisticUnitItem | null>(null)

  const [quantity, setQuantity] =
    useState('')

  const [cameraMode, setCameraMode] =
    useState<CameraMode>(null)

  const [accepted, setAccepted] =
    useState(false)

  const [busy, setBusy] =
    useState(false)

  const [requiresRefresh, setRequiresRefresh] =
    useState(false)

  const [pending, setPending] =
    useState<CreatePickingRequest | null>(null)

  const [errorMessage, setErrorMessage] =
    useState('')

  const requestRef =
    useRef<AbortController | null>(null)

  const pendingRef =
    useRef<CreatePickingRequest | null>(null)

  // Mirrors the "Anuluj" button, including its
  // disabled state while a pick is unconfirmed.
  useBackInterceptor(true, () => {
    if (
      busy ||
      (pending !== null && !requiresRefresh)
    ) {
      return
    }

    if (pendingRef.current) {
      onRecoveryRequired()
    } else {
      onCancel()
    }
  })

  // Synchronizuję stan widoku po zmianie zależności.
  useEffect(() => {
    return () => {
      requestRef.current?.abort()
      requestRef.current = null
    }
  }, [])

  // Obsługuję proces kompletacji zamówień.
  async function runRequest(
    operation: (
      signal: AbortSignal,
    ) => Promise<void>,
    saving = false,
  ) {
    if (requestRef.current) {
      return
    }

    const controller =
      new AbortController()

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

        if (error.status === 403) {
          setErrorMessage(
            'Brak uprawnień do kompletacji.',
          )

          if (saving) {
            setRequiresRefresh(true)
          }

          return
        }

        if (
          saving &&
          (
            error.status === 400 ||
            error.status === 404 ||
            error.status === 409
          )
        ) {
          setRequiresRefresh(true)
          setAccepted(false)

          setErrorMessage(
            'Serwer odrzucił operację. ' +
              'Sprawdź aktualny stan zamówienia ' +
              'oraz zawartość palety. ' +
              error.message,
          )

          return
        }

        if (error.kind === 'configuration') {
          setErrorMessage(error.message)

          if (saving) {
            setRequiresRefresh(true)
          }

          return
        }
      }

      if (saving) {
        setErrorMessage(
          'Nie udało się potwierdzić zapisu. ' +
            'Przejdź do odzyskiwania operacji ' +
            'i sprawdź jej status. Nie pobieraj ' +
            'ponownie towaru.',
        )

        return
      }

      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Nie udało się pobrać danych.',
      )
    } finally {
      if (
        requestRef.current === controller
      ) {
        requestRef.current = null
        setBusy(false)
      }
    }
  }

  // Obsługuję proces kompletacji zamówień.
  function resetPallet() {
    setPallet(null)
    setLocation(null)
    setProduct(null)
    setProductCode('')
    setProductVerified(false)
    setSelectedItem(null)
    setQuantity('')
    setAccepted(false)
  }

  // Pobieram dane dotyczące kompletacji zamówień.
  function searchPallet(value: string) {
    if (
      requestRef.current ||
      pendingRef.current ||
      requiresRefresh
    ) {
      return
    }

    const code = normalizeBarcode(value)
    const error = validateBarcode(code)

    setCameraMode(null)
    resetPallet()

    if (error || code.length > 100) {
      setErrorMessage(
        error ?? 'Nieprawidłowy kod palety.',
      )
      return
    }

    Keyboard.dismiss()
    setPalletCode(code)

    void runRequest(async signal => {
      const matches =
        await findLogisticUnitsByCode(
          token,
          code,
          signal,
        )

      if (signal.aborted) {
        return
      }

      if (matches.length !== 1) {
        setErrorMessage(
          matches.length === 0
            ? 'Nie znaleziono palety.'
            : 'Znaleziono kilka pasujących palet.',
        )
        return
      }

      const details =
        await getLogisticUnitDetails(
          token,
          matches[0].id,
          signal,
        )

      if (signal.aborted) {
        return
      }

      if (
        details.unit.status !== 'Stored' ||
        details.unit.storageLocationId === null
      ) {
        setErrorMessage(
          'Pobierać można tylko z odłożonej palety.',
        )
        return
      }

      const currentLocation =
        await getStorageLocation(
          token,
          details.unit.storageLocationId,
          signal,
        )

      if (signal.aborted) {
        return
      }

      if (
        !currentLocation.isActive ||
        currentLocation.warehouseId !==
          order.warehouseId
      ) {
        setErrorMessage(
          'Paleta znajduje się w niewłaściwym ' +
            'magazynie lub nieaktywnej lokalizacji.',
        )
        return
      }

      const matchingItems =
        details.items.filter(item =>
          item.productId === line.item.productId &&
          item.quantity > 0 &&
          (
            line.item.productBatchId === null ||
            item.productBatchId ===
              line.item.productBatchId
          ),
        )

      if (matchingItems.length === 0) {
        setErrorMessage(
          'Na palecie nie ma wymaganego ' +
            'produktu lub właściwej partii.',
        )
        return
      }

      const productDetails =
        await getProduct(
          token,
          line.item.productId,
          signal,
        )

      if (signal.aborted) {
        return
      }

      if (!productDetails.isActive) {
        setErrorMessage(
          'Produkt jest nieaktywny.',
        )
        return
      }

      setPallet({
        ...details,
        items: matchingItems,
      })

      setLocation(currentLocation)
      setProduct(productDetails)
    })
  }

  // Obsługuję produkt.
  function verifyProduct(value: string) {
    if (
      requestRef.current ||
      pendingRef.current ||
      requiresRefresh
    ) {
      return
    }

    const code = normalizeBarcode(value)

    setCameraMode(null)
    setProductCode(code)
    setProductVerified(false)
    setSelectedItem(null)
    setQuantity('')
    setAccepted(false)

    const error = validateBarcode(code)

    if (error || !product) {
      setErrorMessage(
        error ?? 'Najpierw wybierz paletę.',
      )
      return
    }

    const matches =
      product.code.toUpperCase() ===
        code.toUpperCase() ||
      isSameEan(product.ean, code)

    if (!matches) {
      setErrorMessage(
        'Zeskanowany produkt nie odpowiada ' +
          'pozycji zamówienia.',
      )
      return
    }

    setProductVerified(true)
    setErrorMessage('')

    if (pallet?.items.length === 1) {
      setSelectedItem(pallet.items[0])
    }
  }

  // Obsługuję zdarzenie dotyczące kompletacji zamówień.
  function handleScan(scan: ScanResult) {
    const mode = cameraMode

    setCameraMode(null)

    if (mode === 'pallet') {
      searchPallet(scan.code)
    } else if (mode === 'product') {
      verifyProduct(scan.code)
    }
  }

  const maximumQuantity = selectedItem
    ? Math.min(
        selectedItem.quantity,
        line.quantityRemaining,
      )
    : 0

  const amount = parseQuantity(quantity)

  const locked =
    busy ||
    pending !== null ||
    requiresRefresh

  const canSubmit =
    !locked &&
    accepted &&
    cameraMode === null &&
    order.status === 'Released' &&
    productVerified &&
    selectedItem !== null &&
    amount !== null &&
    amount <= maximumQuantity

  let submitHint = ''

  if (
    !locked &&
    cameraMode === null &&
    order.status === 'Released' &&
    productVerified &&
    selectedItem !== null
  ) {
    if (!quantity.trim()) {
      submitHint = 'Wprowadź ilość pobieraną.'
    } else if (amount === null) {
      submitHint =
        'Ilość musi być większa od zera ' +
        'i mieć maksymalnie trzy miejsca ' +
        'po przecinku.'
    } else if (
      amount <= maximumQuantity &&
      !accepted
    ) {
      submitHint =
        'Zaznacz potwierdzenie fizycznego ' +
        'pobrania towaru.'
    }
  }

  // Obsługuję proces kompletacji zamówień.
  function sendRequest(
    request: CreatePickingRequest,
  ) {
    if (requestRef.current) {
      return
    }

    void runRequest(async signal => {
      const operation =
        await submitDurablePicking(
          token,
          userId,
          order.id,
          request,
          signal,
        )

      if (signal.aborted) {
        return
      }

      pendingRef.current = null
      setPending(null)

      onPicked(operation)
    }, true)
  }

  // Obsługuję proces kompletacji zamówień.
  function submit() {
    if (
      !canSubmit ||
      !selectedItem ||
      amount === null ||
      requestRef.current ||
      pendingRef.current
    ) {
      return
    }

    Keyboard.dismiss()

    let requestId: string

    try {
      requestId = randomUUID()
    } catch {
      setErrorMessage(
        'Nie udało się utworzyć identyfikatora operacji.',
      )
      return
    }

    const request: CreatePickingRequest = {
      requestId,
      warehouseOrderItemId: line.item.id,
      logisticUnitItemId: selectedItem.id,
      quantity: amount,
    }

    pendingRef.current = request
    setPending(request)

    sendRequest(request)
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        Pobranie produktu
      </Text>

      <Text style={styles.description}>
        Zamówienie: {order.number}
      </Text>

      <Text style={styles.code}>
        {line.item.productCode}
      </Text>

      <Text style={styles.value}>
        {line.item.productName}
      </Text>

      <Text style={styles.description}>
        Wymagana partia: {
          line.item.batchNumber ?? 'Dowolna'
        }
      </Text>

      <View style={styles.summary}>
        <Text style={styles.label}>
          Pozostało do pobrania
        </Text>

        <Text style={styles.quantity}>
          {line.quantityRemaining}
        </Text>
      </View>

      <View style={styles.divider} />

      <Text style={styles.sectionTitle}>
        1. Paleta źródłowa
      </Text>

      {cameraMode === 'pallet' ? (
        <BarcodeScanner
          onScan={handleScan}
          onCancel={() => {
            setCameraMode(null)
          }}
        />
      ) : (
        <>
          <TextInput
            accessibilityLabel="Kod palety"
            style={styles.input}
            value={palletCode}
            onChangeText={value => {
              setPalletCode(value)
              resetPallet()
              setErrorMessage('')
            }}
            editable={!locked}
            placeholder="Kod palety"
            placeholderTextColor={
              colors.textSecondary
            }
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={100}
            returnKeyType="search"
            onSubmitEditing={event => {
              if (!locked) {
                searchPallet(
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
                searchPallet(palletCode)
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
                setAccepted(false)
                setCameraMode('pallet')
              }}
              style={[
                styles.secondaryButton,
                styles.flexButton,
                locked && styles.disabled,
              ]}
            >
              <Text style={styles.secondaryText}>
                Skanuj paletę
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {pallet && location && (
        <View style={styles.summary}>
          <Text style={styles.successText}>
            ✓ Paleta zweryfikowana
          </Text>

          <Text style={styles.code}>
            {pallet.unit.code}
          </Text>

          <Text style={styles.label}>
            Magazyn
          </Text>

          <Text style={styles.value}>
            {location.warehouseCode}
          </Text>

          <Text style={styles.label}>
            Lokalizacja
          </Text>

          <Text style={styles.code}>
            {location.code}
          </Text>

          <Text style={styles.description}>
            Strefa: {location.warehouseZoneCode}
          </Text>
        </View>
      )}

      {pallet && product && (
        <>
          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>
            2. Weryfikacja produktu
          </Text>

          {cameraMode === 'product' ? (
            <BarcodeScanner
              onScan={handleScan}
              onCancel={() => {
                setCameraMode(null)
              }}
            />
          ) : (
            <>
              <TextInput
                accessibilityLabel="Kod lub EAN produktu"
                style={styles.input}
                value={productCode}
                onChangeText={value => {
                  setProductCode(value)
                  setProductVerified(false)
                  setSelectedItem(null)
                  setQuantity('')
                  setAccepted(false)
                  setErrorMessage('')
                }}
                editable={!locked}
                placeholder="Kod lub EAN"
                placeholderTextColor={
                  colors.textSecondary
                }
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={100}
                returnKeyType="done"
                onSubmitEditing={event => {
                  if (!locked) {
                    verifyProduct(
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
                    verifyProduct(productCode)
                  }}
                  style={[
                    styles.button,
                    styles.flexButton,
                    locked && styles.disabled,
                  ]}
                >
                  <Text style={styles.buttonText}>
                    Sprawdź
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  disabled={locked}
                  onPress={() => {
                    Keyboard.dismiss()
                    setAccepted(false)
                    setCameraMode('product')
                  }}
                  style={[
                    styles.secondaryButton,
                    styles.flexButton,
                    locked && styles.disabled,
                  ]}
                >
                  <Text style={styles.secondaryText}>
                    Skanuj produkt
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          {productVerified && (
            <Text style={styles.successText}>
              ✓ Produkt zgodny z zamówieniem
            </Text>
          )}
        </>
      )}

      {pallet && productVerified && (
        <>
          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>
            3. Wybór partii
          </Text>

          {pallet.items.map(item => {
            const selected =
              selectedItem?.id === item.id

            return (
              <Pressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: selected,
                }}
                disabled={locked}
                onPress={() => {
                  setSelectedItem(item)
                  setQuantity('')
                  setAccepted(false)
                  setErrorMessage('')
                }}
                style={[
                  styles.option,
                  selected &&
                    styles.optionSelected,
                ]}
              >
                <Text style={styles.value}>
                  {selected ? '✓ ' : ''}
                  {item.batchNumber ?? 'Bez partii'}
                </Text>

                <Text style={styles.description}>
                  Dostępne: {item.quantity}
                </Text>
              </Pressable>
            )
          })}
        </>
      )}

      {selectedItem && product && (
        <>
          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>
            4. Ilość pobierana
          </Text>

          <Text style={styles.description}>
            Dostępne na palecie: {
              selectedItem.quantity
            }
          </Text>

          <Text style={styles.description}>
            Pozostało w zamówieniu: {
              line.quantityRemaining
            }
          </Text>

          <Text style={styles.value}>
            Maksymalnie: {maximumQuantity}
            {' '}
            {product.unitOfMeasureSymbol}
          </Text>

          <View style={styles.buttonRow}>
            <TextInput
              accessibilityLabel="Ilość pobierana"
              style={[
                styles.input,
                styles.quantityInput,
              ]}
              value={quantity}
              onChangeText={value => {
                setQuantity(value)
                setAccepted(false)
              }}
              editable={!locked}
              keyboardType="decimal-pad"
              maxLength={13}
              placeholder="0"
              placeholderTextColor={
                colors.textSecondary
              }
            />

            <Text style={styles.value}>
              {product.unitOfMeasureSymbol}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={locked}
            onPress={() => {
              setQuantity(
                String(maximumQuantity),
              )
              setAccepted(false)
            }}
            style={[
              styles.secondaryButton,
              locked && styles.disabled,
            ]}
          >
            <Text style={styles.secondaryText}>
              Pobierz maksymalną ilość
            </Text>
          </Pressable>

          {amount !== null &&
            amount > maximumQuantity && (
              <Text style={styles.errorText}>
                Ilość przekracza dopuszczalny limit.
              </Text>
            )}

          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              Potwierdź operację dopiero
              po fizycznym pobraniu towaru.
            </Text>
          </View>

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{
              checked: accepted,
              disabled: locked,
            }}
            disabled={locked}
            onPress={() => {
              setAccepted(previous => !previous)
            }}
            style={styles.checkboxRow}
          >
            <View
              style={[
                styles.checkbox,
                accepted &&
                  styles.checkboxSelected,
              ]}
            >
              {accepted && (
                <Text style={styles.checkmark}>
                  ✓
                </Text>
              )}
            </View>

            <Text style={styles.checkboxLabel}>
              Potwierdzam pobranie wskazanej
              ilości produktu z tej palety.
            </Text>
          </Pressable>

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
              Potwierdź pobranie
            </Text>
          </Pressable>
        </>
      )}

      {busy && (
        <View style={styles.loading}>
          <ActivityIndicator
            color={colors.primary}
          />

          <Text style={styles.description}>
            Przetwarzanie operacji...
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

      {pending && !busy && (
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            Operacja wymaga weryfikacji.
            Nie pobieraj ponownie towaru.
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={onRecoveryRequired}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Przejdź do odzyskiwania
            </Text>
          </Pressable>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        disabled={
          busy ||
          (
            pending !== null &&
            !requiresRefresh
          )
        }
        onPress={() => {
          if (pendingRef.current) {
            onRecoveryRequired()
          } else {
            onCancel()
          }
        }}
        style={[
          styles.secondaryButton,
          (
            busy ||
            (
              pending !== null &&
              !requiresRefresh
            )
          ) && styles.disabled,
        ]}
      >
        <Text style={styles.secondaryText}>
          {requiresRefresh
            ? 'Odśwież zamówienie'
            : 'Anuluj'}
        </Text>
      </Pressable>
    </View>
  )
}
