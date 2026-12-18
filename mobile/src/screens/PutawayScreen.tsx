import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import { ApiError } from '../api/apiError'

import {
  findLogisticUnitsByCode,
  getLogisticUnitDetails,
  storeLogisticUnit,
} from '../api/logisticUnitsApi'

import {
  findStorageLocationsByCode,
} from '../api/storageLocationsApi'

import BarcodeScanner
  from '../components/BarcodeScanner'

import type {
  LogisticUnit,
  LogisticUnitDetails,
} from '../types/logisticUnits'

import type {
  StorageLocation,
} from '../types/storageLocations'

import type {
  ScanResult,
} from '../types/scanner'

import {
  normalizeBarcode,
  validateBarcode,
} from '../utils/barcodeValidation'

import {
  getLogisticUnitStatus,
} from '../utils/logisticUnitStatus'

import { colors } from '../theme/colors'

import { styles }
  from '../styles/PutawayScreen.styles'

type Props = {
  token: string
  onSessionInvalid: () => void
}

// Pamiętam, czy aparat czyta teraz kod palety, lokalizacji, czy jest zamknięty.
type CameraMode =
  | 'pallet'
  | 'location'
  | null

// Ekran odkładania: skanuję nową paletę i odkładam ją na wybraną lokalizację.
export default function PutawayScreen({
  token,
  onSessionInvalid,
}: Props) {
  const [palletCode, setPalletCode] =
    useState('')

  const [locationCode, setLocationCode] =
    useState('')

  // Paleta z pozycjami oraz kandydaci na lokalizację docelową.
  const [details, setDetails] =
    useState<LogisticUnitDetails | null>(
      null,
    )

  const [locations, setLocations] =
    useState<StorageLocation[]>([])

  const [destination, setDestination] =
    useState<StorageLocation | null>(null)

  const [completedUnit, setCompletedUnit] =
    useState<LogisticUnit | null>(null)

  const [cameraMode, setCameraMode] =
    useState<CameraMode>(null)

  const [busy, setBusy] =
    useState(false)

  // Gdy wynik zapisu jest niepewny, wymagam ponownego odczytu palety.
  const [requiresRefresh, setRequiresRefresh] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  // Kontroler aktywnego żądania — pilnuję, żeby leciało tylko jedno naraz.
  const requestRef =
    useRef<AbortController | null>(null)

  // Blokuję otwarcie drugiego okna potwierdzenia, gdy pierwsze jeszcze wisi.
  const confirmationRef = useRef(false)

  // Przy opuszczeniu ekranu przerywam żądanie i zdejmuję blokadę potwierdzenia.
  useEffect(() => {
    return () => {
      requestRef.current?.abort()
      requestRef.current = null
      confirmationRef.current = false
    }
  }, [])

  // Odpalam żądanie z AbortController i jednym miejscem obsługi błędów sesji i API.
  async function runRequest(
    operation: (
      signal: AbortSignal,
    ) => Promise<void>,
    saving = false,
  ) {
    if (requestRef.current) {
      return
    }

    const controller = new AbortController()

    requestRef.current = controller

    setBusy(true)
    setErrorMessage('')

    try {
      await operation(controller.signal)
    } catch (error) {
      // Po przerwaniu żądania nie pokazuję żadnego błędu.
      if (controller.signal.aborted) {
        return
      }

      if (error instanceof ApiError) {
        // Sesja wygasła lub trzeba zmienić hasło, więc odsyłam do logowania.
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
            'Brak uprawnień do tej operacji.',
          )
          return
        }

        if (error.kind === 'configuration') {
          setErrorMessage(error.message)
          return
        }

        // Serwer odrzucił odłożenie, więc przed kolejną próbą wymagam odświeżenia.
        if (saving && error.status === 400) {
          setRequiresRefresh(true)

          setErrorMessage(
            'Serwer odrzucił odłożenie. ' +
              'Sprawdź status palety oraz ' +
              'dopuszczalność lokalizacji. ' +
              'Odczytaj ponownie dane palety.',
          )
          return
        }
      }

      // Nie wiem, czy paleta się zapisała, więc blokuję ekran do ponownego odczytu.
      if (saving) {
        setRequiresRefresh(true)

        setErrorMessage(
          'Nie udało się potwierdzić wyniku zapisu. ' +
            'Paleta mogła zostać odłożona. ' +
            'Sprawdź jej aktualny status ' +
            'przed ponowną próbą.',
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

  // Czyszczę wybraną lokalizację i listę wyników.
  function resetLocation() {
    setLocationCode('')
    setLocations([])
    setDestination(null)
  }

  // Zaczynam odkładanie od nowa, o ile nic się teraz nie wysyła.
  function resetOperation() {
    if (requestRef.current) {
      return
    }

    setPalletCode('')
    setDetails(null)
    setCompletedUnit(null)
    setCameraMode(null)
    setRequiresRefresh(false)
    setErrorMessage('')

    resetLocation()
  }

  // Po zeskanowaniu palety pobieram jej szczegóły i sprawdzam, czy da się ją odłożyć.
  function searchPallet(value: string) {
    if (requestRef.current) {
      return
    }

    const code = normalizeBarcode(value)
    const error = validateBarcode(code)

    setCameraMode(null)

    if (error || code.length > 100) {
      setErrorMessage(
        error ?? 'Kod może mieć maksymalnie 100 znaków.',
      )
      return
    }

    Keyboard.dismiss()

    setPalletCode(code)
    setDetails(null)
    setCompletedUnit(null)

    resetLocation()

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
            ? 'Nie znaleziono palety o podanym kodzie.'
            : 'Znaleziono kilka pasujących palet.',
        )
        return
      }

      const result =
        await getLogisticUnitDetails(
          token,
          matches[0].id,
          signal,
        )

      if (signal.aborted) {
        return
      }

      setDetails(result)
      setRequiresRefresh(false)

      // Odkładam tylko nowe palety bez lokalizacji i z jakąkolwiek zawartością.
      if (result.unit.status !== 'Created') {
        setErrorMessage(
          'Ta paleta nie oczekuje na pierwsze odłożenie. ' +
            'Aktualny status: ' +
            getLogisticUnitStatus(
              result.unit.status,
            ).label,
        )
        return
      }

      if (result.unit.storageLocationId !== null) {
        setErrorMessage(
          'Paleta posiada już przypisaną lokalizację.',
        )
        return
      }

      if (result.items.length === 0) {
        setErrorMessage(
          'Nie można odłożyć pustej palety.',
        )
      }
    })
  }

  // Szukam lokalizacji w magazynie palety; wcześniej upewniam się, że paleta jest gotowa.
  function searchLocation(value: string) {
    if (
      requestRef.current ||
      requiresRefresh ||
      !details ||
      details.unit.status !== 'Created' ||
      details.unit.storageLocationId !== null ||
      details.items.length === 0
    ) {
      return
    }

    const code = normalizeBarcode(value)
    const error = validateBarcode(code)

    setCameraMode(null)

    setDestination(null)
    setLocations([])

    if (error || code.length > 100) {
      setErrorMessage(
        error ?? 'Kod może mieć maksymalnie 100 znaków.',
      )
      return
    }

    Keyboard.dismiss()

    setLocationCode(code)

    void runRequest(async signal => {
      const matches =
        await findStorageLocationsByCode(
          token,
          code,
          details.unit.sourceWarehouseId
            ?? undefined,
          signal,
        )

      if (signal.aborted) {
        return
      }

      setLocations(matches)

      if (matches.length === 0) {
        setErrorMessage(
          'Nie znaleziono aktywnej lokalizacji ' +
            'o tym kodzie w dozwolonym magazynie.',
        )
        return
      }

      // Przy jednym trafieniu od razu ustawiam je jako cel.
      if (matches.length === 1) {
        setDestination(matches[0])
      }
    })
  }

  // Zeskanowany kod przekazuję do wyszukiwania palety lub lokalizacji.
  function handleScan(scan: ScanResult) {
    const mode = cameraMode

    setCameraMode(null)

    if (mode === 'pallet') {
      searchPallet(scan.code)
    } else if (mode === 'location') {
      searchLocation(scan.code)
    }
  }

  // Paleta nadaje się do odłożenia: nowa, bez lokalizacji i nie pusta.
  const palletReady =
    details !== null &&
    details.unit.status === 'Created' &&
    details.unit.storageLocationId === null &&
    details.items.length > 0

  const locked =
    busy || requiresRefresh

  const canStore =
    palletReady &&
    destination !== null &&
    !locked &&
    cameraMode === null &&
    completedUnit === null

  // Pytam o potwierdzenie fizycznego odłożenia i dopiero wtedy zapisuję lokalizację.
  function confirmStore() {
    if (
      !canStore ||
      !details ||
      !destination ||
      requestRef.current ||
      confirmationRef.current
    ) {
      return
    }

    const unit = details.unit
    const location = destination

    confirmationRef.current = true

    Alert.alert(
      'Potwierdzenie odłożenia',

      `Paleta: ${unit.code}\n` +
        `Magazyn: ${location.warehouseCode}\n` +
        `Strefa: ${location.warehouseZoneCode}\n` +
        `Lokalizacja: ${location.code}\n\n` +
        'Potwierdzasz fizyczne odłożenie palety?',

      [
        {
          text: 'Anuluj',
          style: 'cancel',
          onPress: () => {
            confirmationRef.current = false
          },
        },
        {
          text: 'Odłóż paletę',
          onPress: () => {
            confirmationRef.current = false

            void runRequest(async signal => {
              const stored =
                await storeLogisticUnit(
                  token,
                  unit.id,
                  {
                    storageLocationId:
                      location.id,
                  },
                  signal,
                )

              if (signal.aborted) {
                return
              }

              setCompletedUnit(stored)
              setRequiresRefresh(false)

              // Podmieniam dane palety na te zwrócone po odłożeniu.
              setDetails(previous =>
                previous
                  ? {
                      ...previous,
                      unit: stored,
                    }
                  : previous,
              )
            }, true)
          },
        },
      ],

      {
        cancelable: true,
        onDismiss: () => {
          confirmationRef.current = false
        },
      },
    )
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {completedUnit ? (
        <View style={styles.card}>
          <Text style={styles.successIcon}>
            ✓
          </Text>

          <Text style={styles.successTitle}>
            Paleta została odłożona
          </Text>

          <Text
            selectable
            style={styles.code}
          >
            {completedUnit.code}
          </Text>

          <View style={styles.divider} />

          <Text style={styles.label}>
            Status
          </Text>

          <Text style={styles.successText}>
            {getLogisticUnitStatus(
              completedUnit.status,
            ).label}
          </Text>

          <Text style={styles.label}>
            Magazyn
          </Text>

          <Text style={styles.value}>
            {destination?.warehouseCode}
          </Text>

          <Text style={styles.label}>
            Strefa
          </Text>

          <Text style={styles.value}>
            {destination?.warehouseZoneCode}
          </Text>

          <Text style={styles.label}>
            Lokalizacja
          </Text>

          <Text style={styles.code}>
            {completedUnit.storageLocationCode}
          </Text>

          <Text style={styles.description}>
            Operacja została zapisana
            w systemie magazynowym.
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={resetOperation}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Odłóż kolejną paletę
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.title}>
              1. Identyfikacja palety
            </Text>

            <Text style={styles.description}>
              Zeskanuj kod jednostki
              logistycznej lub wpisz go ręcznie.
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
                    setDetails(null)
                    resetLocation()
                    setErrorMessage('')
                  }}
                  placeholder="Kod palety"
                  placeholderTextColor={
                    colors.textSecondary
                  }
                  editable={!locked}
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

            {details && (
              <View style={styles.summary}>
                <Text style={styles.code}>
                  {details.unit.code}
                </Text>

                <Text
                  style={[
                    styles.status,
                    {
                      color:
                        getLogisticUnitStatus(
                          details.unit.status,
                        ).color,
                    },
                  ]}
                >
                  {getLogisticUnitStatus(
                    details.unit.status,
                  ).label}
                </Text>

                <Text style={styles.label}>
                  Aktualna lokalizacja
                </Text>

                <Text style={styles.value}>
                  {details.unit.storageLocationCode
                    ?? 'Brak lokalizacji'}
                </Text>

                <Text style={styles.description}>
                  {details.unit.isGeneratedByGoodsReceipt
                    ? 'Paleta z przyjęcia towaru'
                    : 'Paleta utworzona ręcznie'}
                </Text>

                {palletReady && (
                  <Text style={styles.successText}>
                    ✓ Paleta gotowa do odłożenia
                  </Text>
                )}

                <View style={styles.divider} />

                <Text style={styles.sectionTitle}>
                  Zawartość palety
                </Text>

                <Text style={styles.description}>
                  Liczba pozycji: {
                    details.items.length
                  }
                </Text>

                {details.items.map(item => (
                  <View
                    key={item.id}
                    style={styles.itemCard}
                  >
                    <Text style={styles.productCode}>
                      {item.productCode}
                    </Text>

                    <Text style={styles.value}>
                      {item.productName}
                    </Text>

                    <Text style={styles.description}>
                      Partia: {
                        item.batchNumber ?? 'Brak'
                      }
                    </Text>

                    <View style={styles.quantityRow}>
                      <Text style={styles.label}>
                        Ilość
                      </Text>

                      <Text style={styles.quantity}>
                        {item.quantity.toLocaleString(
                          'pl-PL',
                          {
                            maximumFractionDigits: 3,
                          },
                        )}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {palletReady && (
            <View style={styles.card}>
              <Text style={styles.title}>
                2. Lokalizacja docelowa
              </Text>

              <Text style={styles.description}>
                Zeskanuj kod miejsca,
                w którym odkładasz paletę.
              </Text>

              {details.unit.sourceWarehouseId !== null && (
                <Text style={styles.description}>
                  Wyszukiwanie ograniczono
                  do magazynu źródłowego przyjęcia.
                </Text>
              )}

              {cameraMode === 'location' ? (
                <BarcodeScanner
                  onScan={handleScan}
                  onCancel={() => {
                    setCameraMode(null)
                  }}
                />
              ) : (
                <>
                  <TextInput
                    accessibilityLabel="Kod lokalizacji"
                    style={styles.input}
                    value={locationCode}
                    onChangeText={value => {
                      setLocationCode(value)
                      setDestination(null)
                      setLocations([])
                      setErrorMessage('')
                    }}
                    placeholder="Kod lokalizacji"
                    placeholderTextColor={
                      colors.textSecondary
                    }
                    editable={!locked}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={100}
                    returnKeyType="search"
                    onSubmitEditing={event => {
                      if (!locked) {
                        searchLocation(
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
                        searchLocation(locationCode)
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
                        setCameraMode('location')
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
                </>
              )}

              {locations.length > 1 && (
                <Text style={styles.description}>
                  Znaleziono kilka lokalizacji
                  o tym samym kodzie.
                  Wybierz właściwy magazyn i strefę.
                </Text>
              )}

              {locations.map(location => {
                const selected =
                  destination?.id === location.id

                return (
                  <Pressable
                    key={location.id}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: selected,
                    }}
                    disabled={locked}
                    onPress={() => {
                      setDestination(location)
                      setErrorMessage('')
                    }}
                    style={[
                      styles.locationOption,
                      selected &&
                        styles.locationSelected,
                    ]}
                  >
                    <Text style={styles.productCode}>
                      {selected ? '✓ ' : ''}
                      {location.code}
                    </Text>

                    <Text style={styles.value}>
                      Magazyn: {
                        location.warehouseCode
                      }
                    </Text>

                    <Text style={styles.description}>
                      Strefa: {
                        location.warehouseZoneCode
                      }
                    </Text>

                    {location.description && (
                      <Text style={styles.description}>
                        {location.description}
                      </Text>
                    )}
                  </Pressable>
                )
              })}
            </View>
          )}

          {busy && (
            <View style={styles.loading}>
              <ActivityIndicator
                color={colors.primary}
                size="large"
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

          {requiresRefresh && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                searchPallet(palletCode)
              }}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                Sprawdź aktualny status palety
              </Text>
            </Pressable>
          )}

          {palletReady && (
            <View style={styles.card}>
              <Text style={styles.title}>
                3. Potwierdzenie odłożenia
              </Text>

              {destination ? (
                <>
                  <Text style={styles.label}>
                    Paleta
                  </Text>

                  <Text style={styles.value}>
                    {details.unit.code}
                  </Text>

                  <Text style={styles.label}>
                    Lokalizacja docelowa
                  </Text>

                  <Text style={styles.code}>
                    {destination.code}
                  </Text>
                </>
              ) : (
                <Text style={styles.description}>
                  Wybierz lokalizację docelową,
                  aby zakończyć operację.
                </Text>
              )}

              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  disabled: !canStore,
                }}
                disabled={!canStore}
                onPress={confirmStore}
                style={[
                  styles.button,
                  !canStore && styles.disabled,
                ]}
              >
                <Text style={styles.buttonText}>
                  Potwierdź odłożenie
                </Text>
              </Pressable>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={busy || requiresRefresh}
            onPress={resetOperation}
            style={[
              styles.secondaryButton,
              (busy || requiresRefresh) &&
                styles.disabled,
            ]}
          >
            <Text style={styles.secondaryText}>
              Wyczyść operację
            </Text>
          </Pressable>
        </>
      )}

      <Text style={styles.footer}>
        Warehouse Management System
        {' • '}
        Odkładanie palet
      </Text>
    </ScrollView>
  )
}
