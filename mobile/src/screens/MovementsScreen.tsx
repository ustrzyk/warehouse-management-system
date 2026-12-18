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
  findLogisticUnitsByCode,
  getLogisticUnit,
  getLogisticUnitDetails,
  moveLogisticUnit,
} from '../api/logisticUnitsApi'

import {
  findStorageLocationsByCode,
  getStorageLocation,
} from '../api/storageLocationsApi'

import BarcodeScanner
  from '../components/BarcodeScanner'

import type {
  LogisticUnitDetails,
} from '../types/logisticUnits'

import type {
  LogisticUnitMovement,
} from '../types/logisticUnitMovements'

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

import { parseUtcDate } from '../utils/utcDate'

import { colors } from '../theme/colors'

import { styles }
  from '../styles/MovementsScreen.styles'

type Props = {
  token: string
  onSessionInvalid: () => void
}

type CameraMode =
  | 'pallet'
  | 'location'
  | null

export default function MovementsScreen({
  token,
  onSessionInvalid,
}: Props) {
  const [palletCode, setPalletCode] =
    useState('')

  const [locationCode, setLocationCode] =
    useState('')

  const [details, setDetails] =
    useState<LogisticUnitDetails | null>(
      null,
    )

  const [source, setSource] =
    useState<StorageLocation | null>(null)

  const [locations, setLocations] =
    useState<StorageLocation[]>([])

  const [destination, setDestination] =
    useState<StorageLocation | null>(null)

  const [note, setNote] =
    useState('')

  const [cameraMode, setCameraMode] =
    useState<CameraMode>(null)

  const [accepted, setAccepted] =
    useState(false)

  const [busy, setBusy] =
    useState(false)

  const [requiresRefresh, setRequiresRefresh] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const [movement, setMovement] =
    useState<LogisticUnitMovement | null>(
      null,
    )

  const requestRef =
    useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      requestRef.current?.abort()
      requestRef.current = null
    }
  }, [])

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
            'Brak uprawnień do tej operacji.',
          )
          return
        }

        if (error.kind === 'configuration') {
          setErrorMessage(error.message)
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
              'Sprawdź aktualną lokalizację ' +
              'oraz status palety.',
          )

          return
        }
      }

      if (saving) {
        setRequiresRefresh(true)
        setAccepted(false)

        setErrorMessage(
          'Nie udało się potwierdzić wyniku zapisu. ' +
            'Paleta mogła zostać przemieszczona. ' +
            'Odczytaj jej aktualną lokalizację.',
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

  function resetDestination() {
    setLocationCode('')
    setLocations([])
    setDestination(null)
    setAccepted(false)
  }

  function resetOperation() {
    if (requestRef.current) {
      return
    }

    setPalletCode('')
    setDetails(null)
    setSource(null)
    setNote('')
    setMovement(null)
    setCameraMode(null)
    setRequiresRefresh(false)
    setErrorMessage('')

    resetDestination()
  }

  function searchPallet(value: string) {
    if (requestRef.current) {
      return
    }

    const code = normalizeBarcode(value)
    const error = validateBarcode(code)

    setCameraMode(null)
    setDetails(null)
    setSource(null)
    setMovement(null)

    resetDestination()

    if (error || code.length > 100) {
      setErrorMessage(
        error ??
          'Kod może mieć maksymalnie 100 znaków.',
      )
      return
    }

    Keyboard.dismiss()

    setPalletCode(code)
    setNote('')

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

      if (
        result.unit.status !== 'Stored' ||
        result.unit.storageLocationId === null
      ) {
        setRequiresRefresh(false)

        setErrorMessage(
          'Przemieszczać można tylko ' +
            'odłożone palety z lokalizacją. ' +
            'Aktualny status: ' +
            getLogisticUnitStatus(
              result.unit.status,
            ).label,
        )

        return
      }

      const currentLocation =
        await getStorageLocation(
          token,
          result.unit.storageLocationId,
          signal,
        )

      if (signal.aborted) {
        return
      }

      setSource(currentLocation)
      setRequiresRefresh(false)
    })
  }

  function searchLocation(value: string) {
    if (
      requestRef.current ||
      requiresRefresh ||
      !details ||
      !source ||
      details.unit.status !== 'Stored' ||
      details.unit.storageLocationId !== source.id
    ) {
      return
    }

    const code = normalizeBarcode(value)
    const error = validateBarcode(code)

    setCameraMode(null)
    setLocations([])
    setDestination(null)
    setAccepted(false)

    if (error || code.length > 100) {
      setErrorMessage(
        error ??
          'Kod może mieć maksymalnie 100 znaków.',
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
          source.warehouseId,
          signal,
        )

      if (signal.aborted) {
        return
      }

      const allowed = matches.filter(
        location =>
          location.id !== source.id &&
          location.warehouseId ===
            source.warehouseId &&
          location.isActive,
      )

      setLocations(allowed)

      if (allowed.length === 0) {
        setErrorMessage(
          matches.some(
            location => location.id === source.id,
          )
            ? 'Lokalizacja docelowa musi być inna ' +
              'niż aktualna.'
            : 'Nie znaleziono aktywnej lokalizacji ' +
              'w tym samym magazynie.',
        )

        return
      }

      if (
        matches.length === 1 &&
        allowed.length === 1
      ) {
        setDestination(allowed[0])
      }
    })
  }

  function handleScan(scan: ScanResult) {
    const mode = cameraMode

    setCameraMode(null)

    if (mode === 'pallet') {
      searchPallet(scan.code)
    } else if (mode === 'location') {
      searchLocation(scan.code)
    }
  }

  const palletReady =
    details !== null &&
    source !== null &&
    details.unit.status === 'Stored' &&
    details.unit.storageLocationId ===
      source.id

  const locked =
    busy || requiresRefresh

  const canMove =
    palletReady &&
    destination !== null &&
    destination.id !== source?.id &&
    destination.warehouseId ===
      source?.warehouseId &&
    destination.isActive &&
    note.trim().length <= 250 &&
    accepted &&
    cameraMode === null &&
    !locked &&
    movement === null

  function confirmMovement() {
    if (
      !canMove ||
      !details ||
      !source ||
      !destination ||
      requestRef.current
    ) {
      return
    }

    const unit = details.unit
    const from = source
    const to = destination

    Keyboard.dismiss()

    void runRequest(async signal => {
      // Ponowna kontrola danych przed zapisem.
      const current = await getLogisticUnit(
        token,
        unit.id,
        signal,
      )

      if (signal.aborted) {
        return
      }

      if (
        current.status !== 'Stored' ||
        current.storageLocationId !== from.id
      ) {
        setRequiresRefresh(true)
        setAccepted(false)

        setErrorMessage(
          'Status lub lokalizacja palety ' +
            'uległy zmianie. Odśwież dane.',
        )

        return
      }

      const currentDestination =
        await getStorageLocation(
          token,
          to.id,
          signal,
        )

      if (signal.aborted) {
        return
      }

      if (
        !currentDestination.isActive ||
        currentDestination.warehouseId !==
          from.warehouseId ||
        currentDestination.id === from.id ||
        currentDestination.code !== to.code ||
        currentDestination.warehouseZoneId !==
          to.warehouseZoneId
      ) {
        setRequiresRefresh(true)
        setAccepted(false)

        setErrorMessage(
          'Lokalizacja docelowa uległa zmianie. ' +
            'Sprawdź ponownie dane operacji.',
        )

        return
      }

      const result = await moveLogisticUnit(
        token,
        unit.id,
        {
          toStorageLocationId: to.id,
          note: note.trim() || null,
        },
        signal,
      )

      if (signal.aborted) {
        return
      }

      setMovement(result)
      setAccepted(false)
      setRequiresRefresh(false)
    }, true)
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {movement ? (
        <View style={styles.card}>
          <Text style={styles.successIcon}>
            ✓
          </Text>

          <Text style={styles.successTitle}>
            Paleta została przemieszczona
          </Text>

          <Text selectable style={styles.code}>
            {movement.logisticUnitCode}
          </Text>

          <View style={styles.movementSummary}>
            <Text style={styles.label}>
              Lokalizacja źródłowa
            </Text>

            <Text style={styles.code}>
              {movement.fromLocationCode}
            </Text>

            <Text style={styles.arrow}>
              ↓
            </Text>

            <Text style={styles.label}>
              Lokalizacja docelowa
            </Text>

            <Text style={styles.code}>
              {movement.toLocationCode}
            </Text>
          </View>

          <Text style={styles.label}>
            Magazyn
          </Text>

          <Text style={styles.value}>
            {destination?.warehouseCode}
          </Text>

          <Text style={styles.label}>
            Data przemieszczenia
          </Text>

          <Text style={styles.value}>
            {parseUtcDate(
              movement.movedAtUtc,
            ).toLocaleString('pl-PL')}
          </Text>

          <Text style={styles.label}>
            Numer operacji
          </Text>

          <Text style={styles.value}>
            {movement.id}
          </Text>

          {movement.note && (
            <>
              <Text style={styles.label}>
                Notatka
              </Text>

              <Text style={styles.value}>
                {movement.note}
              </Text>
            </>
          )}

          <Text style={styles.successText}>
            ✓ Zapisano historię przemieszczenia
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={resetOperation}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Przemieść kolejną paletę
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
              Zeskanuj kod odłożonej palety
              lub wpisz go ręcznie.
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
                    setSource(null)
                    setNote('')
                    setErrorMessage('')
                    resetDestination()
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

                <Text style={styles.code}>
                  {source?.code ??
                    details.unit.storageLocationCode ??
                    'Brak lokalizacji'}
                </Text>

                {source && (
                  <>
                    <Text style={styles.label}>
                      Magazyn
                    </Text>

                    <Text style={styles.value}>
                      {source.warehouseCode}
                    </Text>

                    <Text style={styles.label}>
                      Strefa
                    </Text>

                    <Text style={styles.value}>
                      {source.warehouseZoneCode}
                    </Text>
                  </>
                )}

                {palletReady && (
                  <Text style={styles.successText}>
                    ✓ Paleta gotowa do przemieszczenia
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

          {palletReady && source && (
            <View style={styles.card}>
              <Text style={styles.title}>
                2. Lokalizacja docelowa
              </Text>

              <Text style={styles.description}>
                Wybierz inną lokalizację
                w magazynie {
                  source.warehouseCode
                }.
              </Text>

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
                    accessibilityLabel="Kod lokalizacji docelowej"
                    style={styles.input}
                    value={locationCode}
                    onChangeText={value => {
                      setLocationCode(value)
                      setDestination(null)
                      setLocations([])
                      setAccepted(false)
                      setErrorMessage('')
                    }}
                    placeholder="Kod lokalizacji docelowej"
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
                        setAccepted(false)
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

              {locations.length > 0 &&
                destination === null && (
                  <Text style={styles.description}>
                    Wybierz właściwą lokalizację
                    docelową oraz strefę.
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
                      setAccepted(false)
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
                      {location.warehouseCode}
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

          {palletReady &&
            source &&
            destination && (
              <View style={styles.card}>
                <Text style={styles.title}>
                  3. Potwierdzenie przemieszczenia
                </Text>

                <View style={styles.movementSummary}>
                  <Text style={styles.label}>
                    Lokalizacja źródłowa
                  </Text>

                  <Text style={styles.code}>
                    {source.code}
                  </Text>

                  <Text style={styles.description}>
                    {source.warehouseZoneCode}
                  </Text>

                  <Text style={styles.arrow}>
                    ↓
                  </Text>

                  <Text style={styles.label}>
                    Lokalizacja docelowa
                  </Text>

                  <Text style={styles.code}>
                    {destination.code}
                  </Text>

                  <Text style={styles.description}>
                    {destination.warehouseZoneCode}
                  </Text>
                </View>

                <Text style={styles.label}>
                  Notatka (opcjonalnie)
                </Text>

                <TextInput
                  accessibilityLabel="Notatka"
                  style={styles.noteInput}
                  value={note}
                  onChangeText={value => {
                    setNote(value)
                    setAccepted(false)
                  }}
                  editable={!locked}
                  placeholder="Powód przemieszczenia"
                  placeholderTextColor={
                    colors.textSecondary
                  }
                  maxLength={250}
                  multiline
                  textAlignVertical="top"
                />

                <Text style={styles.counter}>
                  {note.length}/250
                </Text>

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: accepted,
                    disabled: locked,
                  }}
                  disabled={locked}
                  onPress={() => {
                    setAccepted(previous =>
                      !previous,
                    )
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
                    Potwierdzam fizyczne
                    przemieszczenie palety
                    do wskazanej lokalizacji.
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    disabled: !canMove,
                    busy,
                  }}
                  disabled={!canMove}
                  onPress={confirmMovement}
                  style={[
                    styles.button,
                    !canMove && styles.disabled,
                  ]}
                >
                  <Text style={styles.buttonText}>
                    Potwierdź przemieszczenie
                  </Text>
                </Pressable>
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
                Sprawdź aktualną lokalizację palety
              </Text>
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={locked}
            onPress={resetOperation}
            style={[
              styles.secondaryButton,
              locked && styles.disabled,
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
        Przemieszczanie palet
      </Text>
    </ScrollView>
  )
}
