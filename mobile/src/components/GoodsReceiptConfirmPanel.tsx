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

import { ApiError } from '../api/apiError'

import {
  confirmGoodsReceipt,
} from '../api/goodsReceiptsApi'

import type {
  GoodsReceipt,
  GoodsReceiptDetails,
} from '../types/goodsReceipts'

import { colors } from '../theme/colors'

import { useBackInterceptor } from '../navigation/backInterceptor'

import { styles }
  from '../styles/GoodsReceiptConfirmPanel.styles'

type Props = {
  token: string
  details: GoodsReceiptDetails

  onConfirmed: (
    receipt: GoodsReceipt,
  ) => void

  onCancel: () => void

  onSessionInvalid: () => void
}

// Panel końcowego potwierdzenia przyjęcia: podsumowanie pozycji i zgoda magazyniera.
export default function GoodsReceiptConfirmPanel({
  token,
  details,
  onConfirmed,
  onCancel,
  onSessionInvalid,
}: Props) {
  const { receipt, items } = details

  const [accepted, setAccepted] =
    useState(false)

  const [isSaving, setIsSaving] =
    useState(false)

  // Ustawiam to, gdy nie wiem, jaki jest stan dokumentu na serwerze.
  const [requiresRefresh, setRequiresRefresh] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const requestRef =
    useRef<AbortController | null>(null)

  // W trakcie zapisu nie pozwalam wyjść z panelu przyciskiem wstecz.
  useBackInterceptor(true, () => {
    if (!isSaving) {
      onCancel()
    }
  })

  // Anuluję trwające potwierdzenie, gdy panel znika z ekranu.
  useEffect(() => {
    return () => {
      requestRef.current?.abort()
      requestRef.current = null
    }
  }, [])

  // Potwierdzam tylko roboczy dokument bez palety, z pozycjami i zaznaczoną zgodą.
  const canConfirm =
    receipt.status === 'Draft' &&
    receipt.logisticUnitId === null &&
    items.length > 0 &&
    accepted &&
    !isSaving &&
    !requiresRefresh

  // Wysyłam potwierdzenie i każdy kod błędu zamieniam na konkretną wskazówkę.
  async function handleConfirm() {
    if (
      requestRef.current ||
      !canConfirm
    ) {
      return
    }

    const controller = new AbortController()

    requestRef.current = controller

    setIsSaving(true)
    setErrorMessage('')

    try {
      const confirmed =
        await confirmGoodsReceipt(
          token,
          receipt.id,
          controller.signal,
        )

      if (!controller.signal.aborted) {
        onConfirmed(confirmed)
      }
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      // Po każdym błędzie magazynier musi jeszcze raz świadomie zaznaczyć zgodę.
      setAccepted(false)

      if (error instanceof ApiError) {
        // Wygasła sesja albo wymuszona zmiana hasła: wracam do logowania.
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
            'Brak uprawnień do potwierdzania przyjęć.',
          )

          return
        }

        if (error.status === 404) {
          setRequiresRefresh(true)

          setErrorMessage(
            'Nie znaleziono dokumentu przyjęcia. ' +
              'Odśwież jego dane.',
          )

          return
        }

        if (error.status === 409) {
          setRequiresRefresh(true)

          setErrorMessage(
            'Dokument został zmieniony lub ' +
              'już potwierdzony. ' +
              'Sprawdź jego aktualny status.',
          )

          return
        }

        if (error.status === 400) {
          setRequiresRefresh(true)

          setErrorMessage(
            'Serwer odrzucił potwierdzenie. ' +
              'Sprawdź status dokumentu, magazyn, ' +
              'produkty, partie oraz ilości.',
          )

          return
        }

        if (error.kind === 'configuration') {
          setErrorMessage(error.message)
          return
        }
      }

      // Nie znam wyniku, więc blokuję ponowienie do czasu odświeżenia dokumentu.
      setRequiresRefresh(true)

      setErrorMessage(
        'Nie udało się potwierdzić wyniku operacji. ' +
          'Przyjęcie mogło zostać zapisane. ' +
          'Odśwież dokument przed ponowną próbą.',
      )
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setIsSaving(false)
      }
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        Potwierdzenie przyjęcia
      </Text>

      <Text style={styles.receiptNumber}>
        {receipt.number}
      </Text>

      <Text style={styles.description}>
        Sprawdź zgodność produktów,
        partii i ilości z rzeczywiście
        przyjętym towarem.
      </Text>

      <View style={styles.divider} />

      <Text style={styles.label}>
        Magazyn
      </Text>

      <Text style={styles.value}>
        {receipt.warehouseCode}
      </Text>

      <Text style={styles.label}>
        Dostawca
      </Text>

      <Text style={styles.value}>
        {receipt.supplierName
          ?? 'Nie podano dostawcy'}
      </Text>

      <Text style={styles.label}>
        Liczba pozycji
      </Text>

      <Text style={styles.value}>
        {items.length}
      </Text>

      <View style={styles.divider} />

      <Text style={styles.sectionTitle}>
        Pozycje dokumentu
      </Text>

      {items.length === 0 ? (
        <Text style={styles.errorText}>
          Dokument nie zawiera produktów.
        </Text>
      ) : (
        items.map(item => (
          <View
            key={item.id}
            style={styles.itemCard}
          >
            <Text style={styles.productCode}>
              {item.productCode}
            </Text>

            <Text style={styles.productName}>
              {item.productName}
            </Text>

            <Text style={styles.label}>
              Partia
            </Text>

            <Text style={styles.value}>
              {item.batchNumber ?? 'Bez partii'}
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
        ))
      )}

      <View style={styles.warningBox}>
        <Text style={styles.warningTitle}>
          Uwaga
        </Text>

        <Text style={styles.warningText}>
          Potwierdzenie zmieni status
          dokumentu na Przyjęte oraz
          automatycznie wygeneruje paletę.
        </Text>

        <Text style={styles.warningText}>
          Po zatwierdzeniu dodawanie
          kolejnych pozycji nie będzie
          możliwe.
        </Text>

        <Text style={styles.warningText}>
          Paleta będzie oczekiwała
          na odłożenie do lokalizacji
          magazynowej.
        </Text>
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{
          checked: accepted,
          disabled:
            isSaving || requiresRefresh,
        }}
        disabled={
          isSaving || requiresRefresh
        }
        onPress={() => {
          setAccepted(previous => !previous)
        }}
        style={styles.checkboxRow}
      >
        <View
          style={[
            styles.checkbox,
            accepted && styles.checkboxSelected,
          ]}
        >
          {accepted && (
            <Text style={styles.checkmark}>
              ✓
            </Text>
          )}
        </View>

        <Text style={styles.checkboxLabel}>
          Potwierdzam zgodność produktów,
          partii oraz ilości w dokumencie.
        </Text>
      </Pressable>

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

      <Pressable
        accessibilityRole="button"
        accessibilityState={{
          disabled: !canConfirm,
          busy: isSaving,
        }}
        disabled={!canConfirm}
        onPress={() => {
          void handleConfirm()
        }}
        style={[
          styles.button,
          !canConfirm && styles.disabled,
        ]}
      >
        {isSaving ? (
          <View style={styles.savingRow}>
            <ActivityIndicator
              color={colors.white}
            />

            <Text style={styles.buttonText}>
              Potwierdzanie...
            </Text>
          </View>
        ) : (
          <Text style={styles.buttonText}>
            Potwierdź przyjęcie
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
          {requiresRefresh
            ? 'Odśwież dokument'
            : 'Anuluj'}
        </Text>
      </Pressable>

      <Text style={styles.footer}>
        Operacja zostanie zapisana
        w historii systemu magazynowego.
      </Text>
    </View>
  )
}
