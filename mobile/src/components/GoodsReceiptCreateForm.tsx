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

import {
  getActiveWarehouses,
} from '../api/warehousesApi'

import {
  createGoodsReceipt,
} from '../api/goodsReceiptsApi'

import BarcodeScanner from './BarcodeScanner'

import type {
  Warehouse,
} from '../types/warehouses'

import type {
  GoodsReceipt,
} from '../types/goodsReceipts'

import type {
  ScanResult,
} from '../types/scanner'

import {
  normalizeBarcode,
  validateBarcode,
} from '../utils/barcodeValidation'

import { colors } from '../theme/colors'

import { useBackInterceptor } from '../navigation/backInterceptor'

import { styles }
  from '../styles/GoodsReceiptCreateForm.styles'

type Props = {
  token: string
  onCreated: (receipt: GoodsReceipt) => void
  onCancel: () => void
  onSessionInvalid: () => void
}

// Formularz zakładania nowego przyjęcia: numer dokumentu, magazyn i opcjonalny dostawca.
export default function GoodsReceiptCreateForm({
  token,
  onCreated,
  onCancel,
  onSessionInvalid,
}: Props) {
  const [number, setNumber] = useState('')
  const [supplierName, setSupplierName] = useState('')

  const [warehouses, setWarehouses] =
    useState<Warehouse[]>([])

  const [warehouseId, setWarehouseId] =
    useState<number | null>(null)

  const [cameraOpen, setCameraOpen] =
    useState(false)

  const [loadingWarehouses, setLoadingWarehouses] =
    useState(true)

  const [warehouseError, setWarehouseError] =
    useState('')

  // Zmieniam ten licznik, żeby ponownie pobrać listę magazynów.
  const [loadAttempt, setLoadAttempt] =
    useState(0)

  const [isSaving, setIsSaving] =
    useState(false)

  // Blokuję formularz, gdy nie wiem, czy zapis doszedł do serwera.
  const [saveUncertain, setSaveUncertain] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const saveRef =
    useRef<AbortController | null>(null)

  // Podczas zapisu ignoruję przycisk wstecz, żeby nie zgubić wyniku.
  useBackInterceptor(true, () => {
    if (!isSaving) {
      onCancel()
    }
  })

  // Trzymam najnowszy callback w refie, żeby nie restartować pobierania magazynów.
  const invalidSessionRef =
    useRef(onSessionInvalid)

  useEffect(() => {
    invalidSessionRef.current =
      onSessionInvalid
  }, [onSessionInvalid])

  // Pobieram aktywne magazyny i anuluję żądanie przy zmianie tokenu lub odmontowaniu.
  useEffect(() => {
    const controller = new AbortController()

    async function loadWarehouses() {
      try {
        const result =
          await getActiveWarehouses(
            token,
            controller.signal,
          )

        if (controller.signal.aborted) {
          return
        }

        setWarehouses(result)

        // Zostawiam wybór tylko wtedy, gdy ten magazyn nadal jest na liście.
        setWarehouseId(previous =>
          result.some(item => item.id === previous)
            ? previous
            : null,
        )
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

        setWarehouses([])
        setWarehouseId(null)

        setWarehouseError(
          error instanceof ApiError
            ? error.message
            : 'Nie udało się pobrać magazynów.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoadingWarehouses(false)
        }
      }
    }

    void loadWarehouses()

    return () => {
      controller.abort()
    }
  }, [token, loadAttempt])

  // Przerywam niedokończony zapis, gdy formularz znika.
  useEffect(() => {
    return () => {
      saveRef.current?.abort()
    }
  }, [])

  // Zeskanowany kod sprawdzam i wpisuję jako numer dokumentu wielkimi literami.
  function handleScan(scan: ScanResult) {
    setCameraOpen(false)

    const value = normalizeBarcode(scan.code)
    const error = validateBarcode(value)

    if (error || value.length > 50) {
      setErrorMessage(
        error ??
          'Numer dokumentu może mieć maksymalnie 50 znaków.',
      )

      return
    }

    setNumber(value.toUpperCase())
    setErrorMessage('')
  }

  // Waliduję dane lokalnie, a potem jeden raz tworzę dokument na serwerze.
  async function handleSubmit() {
    if (
      saveRef.current ||
      isSaving ||
      saveUncertain ||
      loadingWarehouses
    ) {
      return
    }

    const documentNumber =
      normalizeBarcode(number).toUpperCase()

    const validationError =
      validateBarcode(documentNumber)

    if (validationError || documentNumber.length > 50) {
      setErrorMessage(
        validationError ??
          'Numer dokumentu może mieć maksymalnie 50 znaków.',
      )

      return
    }

    // Sprawdzam, czy wybrany magazyn wciąż jest na liście aktywnych.
    if (
      warehouseId === null ||
      !warehouses.some(warehouse =>
        warehouse.id === warehouseId &&
        warehouse.isActive,
      )
    ) {
      setErrorMessage(
        'Wybierz aktywny magazyn.',
      )

      return
    }

    if (supplierName.trim().length > 150) {
      setErrorMessage(
        'Nazwa dostawcy może mieć maksymalnie 150 znaków.',
      )

      return
    }

    Keyboard.dismiss()

    const controller = new AbortController()

    saveRef.current = controller

    setIsSaving(true)
    setErrorMessage('')

    try {
      const receipt = await createGoodsReceipt(
        token,
        {
          number: documentNumber,
          warehouseId,
          supplierName:
            supplierName.trim() || null,
        },
        controller.signal,
      )

      if (!controller.signal.aborted) {
        onCreated(receipt)
      }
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
          invalidSessionRef.current()
          return
        }

        if (error.status === 409) {
          setErrorMessage(
            'Konflikt zapisu. Sprawdź, czy dokument ' +
              'o tym numerze już istnieje.',
          )

          return
        }

        if (error.status === 400) {
          setErrorMessage(
            'Nieprawidłowe dane dokumentu. ' +
              'Sprawdź numer i wybrany magazyn.',
          )

          return
        }

        if (error.status === 403) {
          setErrorMessage(
            'Brak uprawnień do tworzenia przyjęć.',
          )

          return
        }

        if (error.kind === 'configuration') {
          setErrorMessage(error.message)
          return
        }
      }

      // Nie ponawiamy automatycznie operacji POST.
      // Dokument mógł zostać zapisany przez serwer.
      setSaveUncertain(true)

      setErrorMessage(
        'Nie udało się potwierdzić wyniku zapisu. ' +
          `Wróć do listy i wyszukaj dokument ${documentNumber} ` +
          'przed ponowną próbą utworzenia.',
      )
    } finally {
      if (saveRef.current === controller) {
        saveRef.current = null
      }

      if (!controller.signal.aborted) {
        setIsSaving(false)
      }
    }
  }

  // Przycisk zapisu odblokowuję dopiero przy komplecie danych i bez trwających akcji.
  const canSubmit =
    !isSaving &&
    !saveUncertain &&
    !loadingWarehouses &&
    !cameraOpen &&
    !warehouseError &&
    warehouseId !== null &&
    Boolean(number.trim())

  // Podpowiadam magazynierowi, którego kroku jeszcze brakuje.
  let submitHint = ''

  if (
    !canSubmit &&
    !isSaving &&
    !saveUncertain &&
    !warehouseError
  ) {
    if (loadingWarehouses) {
      submitHint = 'Poczekaj na pobranie magazynów.'
    } else if (cameraOpen) {
      submitHint = 'Zakończ skanowanie dokumentu.'
    } else if (!number.trim()) {
      submitHint =
        'Wprowadź lub zeskanuj numer dokumentu.'
    } else if (warehouseId === null) {
      submitHint = 'Wybierz aktywny magazyn.'
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        Nowe przyjęcie
      </Text>

      <Text style={styles.description}>
        Utwórz dokument przyjęcia towaru.
        Produkty zostaną dodane w kolejnym kroku.
      </Text>

      <Text style={styles.label}>
        Numer dokumentu *
      </Text>

      {cameraOpen ? (
        <BarcodeScanner
          onScan={handleScan}
          onCancel={() => {
            setCameraOpen(false)
          }}
        />
      ) : (
        <>
          <TextInput
            accessibilityLabel="Numer dokumentu"
            style={styles.input}
            value={number}
            onChangeText={value => {
              setNumber(value)
              setErrorMessage('')
            }}
            placeholder="np. GR-MOBILE-001"
            placeholderTextColor={
              colors.textSecondary
            }
            maxLength={50}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={
              !isSaving && !saveUncertain
            }
          />

          <Pressable
            accessibilityRole="button"
            disabled={
              isSaving || saveUncertain
            }
            onPress={() => {
              Keyboard.dismiss()
              setCameraOpen(true)
            }}
            style={[
              styles.secondaryButton,
              (isSaving || saveUncertain) &&
                styles.disabled,
            ]}
          >
            <Text style={styles.secondaryText}>
              Skanuj numer dokumentu
            </Text>
          </Pressable>
        </>
      )}

      <Text style={styles.label}>
        Magazyn *
      </Text>

      {loadingWarehouses ? (
        <View style={styles.loading}>
          <ActivityIndicator
            color={colors.primary}
          />

          <Text style={styles.description}>
            Pobieranie magazynów...
          </Text>
        </View>
      ) : warehouseError ? (
        <>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {warehouseError}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setLoadingWarehouses(true)
              setWarehouseError('')
              setLoadAttempt(previous =>
                previous + 1,
              )
            }}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Ponów pobieranie magazynów
            </Text>
          </Pressable>
        </>
      ) : warehouses.length === 0 ? (
        <Text style={styles.errorText}>
          Brak aktywnych magazynów w systemie.
        </Text>
      ) : (
        warehouses.map(warehouse => {
          const selected =
            warehouseId === warehouse.id

          return (
            <Pressable
              key={warehouse.id}
              accessibilityRole="radio"
              accessibilityState={{
                checked: selected,
                disabled:
                  isSaving || saveUncertain,
              }}
              disabled={
                isSaving || saveUncertain
              }
              onPress={() => {
                setWarehouseId(warehouse.id)
                setErrorMessage('')
              }}
              style={[
                styles.warehouseOption,
                selected &&
                  styles.warehouseSelected,
              ]}
            >
              <View
                style={[
                  styles.radio,
                  selected &&
                    styles.radioSelected,
                ]}
              >
                {selected && (
                  <View style={styles.radioDot} />
                )}
              </View>

              <View style={styles.warehouseInfo}>
                <Text style={styles.warehouseCode}>
                  {warehouse.code}
                </Text>

                <Text style={styles.description}>
                  {warehouse.name}
                </Text>
              </View>
            </Pressable>
          )
        })
      )}

      <Text style={styles.label}>
        Dostawca (opcjonalnie)
      </Text>

      <TextInput
        accessibilityLabel="Nazwa dostawcy"
        style={styles.input}
        value={supplierName}
        onChangeText={value => {
          setSupplierName(value)
          setErrorMessage('')
        }}
        placeholder="Nazwa dostawcy"
        placeholderTextColor={
          colors.textSecondary
        }
        maxLength={150}
        editable={!isSaving && !saveUncertain}
      />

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

      {!!submitHint && (
        <Text
          accessibilityLiveRegion="polite"
          style={styles.submitHint}
        >
          {submitHint}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{
          disabled: !canSubmit,
          busy: isSaving,
        }}
        disabled={!canSubmit}
        onPress={() => {
          void handleSubmit()
        }}
        style={[
          styles.button,
          !canSubmit && styles.disabled,
        ]}
      >
        {isSaving ? (
          <View style={styles.savingRow}>
            <ActivityIndicator
              color={colors.white}
            />

            <Text style={styles.buttonText}>
              Zapisywanie...
            </Text>
          </View>
        ) : (
          <Text style={styles.buttonText}>
            Utwórz przyjęcie
          </Text>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={isSaving}
        onPress={onCancel}
        style={[
          styles.secondaryButton,
          isSaving && styles.disabled,
        ]}
      >
        <Text style={styles.secondaryText}>
          {saveUncertain
            ? 'Wróć do listy przyjęć'
            : 'Anuluj'}
        </Text>
      </Pressable>

      <Text style={styles.footer}>
        Nowy dokument otrzyma status roboczy.
        Utworzenie dokumentu nie zwiększa
        jeszcze stanu magazynowego.
      </Text>
    </View>
  )
}
