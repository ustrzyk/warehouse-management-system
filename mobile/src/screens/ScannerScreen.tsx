import { useState } from 'react'

import {
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import BarcodeScanner
  from '../components/BarcodeScanner'

import WarehouseLookupPanel
  from '../components/WarehouseLookupPanel'

import {
  barcodeFormatNames,
} from '../types/scanner'

import type {
  ScanResult,
} from '../types/scanner'

import type {
  WarehouseLookupTarget,
} from '../types/warehouseLookup'

import {
  MAX_BARCODE_LENGTH,
  normalizeBarcode,
  validateBarcode,
} from '../utils/barcodeValidation'

import { parseUtcDate } from '../utils/utcDate'

import { styles } from '../styles/ScannerScreen.styles'
import { colors } from '../theme/colors'

type Props = {
  token: string
  onOpenResult: (
    target: WarehouseLookupTarget,
  ) => void
  onSessionInvalid: () => void
}

// Ekran skanera: czytam kod aparatem lub ręcznie i pokazuję, co to jest w magazynie.
export default function ScannerScreen({
  token,
  onOpenResult,
  onSessionInvalid,
}: Props) {
  const [cameraOpen, setCameraOpen] =
    useState(false)

  const [manualCode, setManualCode] =
    useState('')

  const [result, setResult] =
    useState<ScanResult | null>(null)

  const [errorMessage, setErrorMessage] =
    useState('')

  // Licznik skanów służy mi jako key, żeby panel wyszukiwania startował od nowa.
  const [scanSequence, setScanSequence] =
    useState(0)

  // Po odczycie zamykam aparat, zapisuję wynik i czyszczę pole ręczne.
  function handleScan(
    scanResult: ScanResult,
  ) {
    setCameraOpen(false)
    setResult(scanResult)
    setErrorMessage('')
    setManualCode('')

    setScanSequence(previous => previous + 1)
  }

  // Chowam klawiaturę, czyszczę poprzedni wynik i włączam aparat.
  function openScanner() {
    Keyboard.dismiss()

    setResult(null)
    setErrorMessage('')
    setCameraOpen(true)
  }

  // Wpisany kod normalizuję i sprawdzam, a potem traktuję jak zwykły skan.
  function handleManualCode(value: string) {
    const code = normalizeBarcode(value)

    const validationError =
      validateBarcode(code)

    if (validationError) {
      setErrorMessage(validationError)
      return
    }

    Keyboard.dismiss()

    handleScan({
      code,
      format: 'manual',
      source: 'manual',
      scannedAtUtc: new Date().toISOString(),
    })
  }

  // Wracam do stanu początkowego bez wyniku i błędów.
  function clearResult() {
    setResult(null)
    setErrorMessage('')
    setManualCode('')
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          Skanowanie kodów
        </Text>

        <Text style={styles.description}>
          Zeskanuj etykietę palety lub
          produktu. Aplikacja automatycznie
          sprawdzi kod w systemie magazynowym.
        </Text>

        {cameraOpen ? (
          <BarcodeScanner
            onScan={handleScan}
            onCancel={() => {
              setCameraOpen(false)
            }}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={openScanner}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Uruchom aparat
            </Text>
          </Pressable>
        )}
      </View>

      {result && (
        <>
          <View style={styles.resultCard}>
            <Text style={styles.success}>
              ✓ Odczytano kod
            </Text>

            <Text
              selectable
              style={styles.resultCode}
            >
              {result.code}
            </Text>

            <View style={styles.divider} />

            <Text style={styles.label}>
              Format
            </Text>

            <Text style={styles.value}>
              {barcodeFormatNames[result.format]
                ?? result.format}
            </Text>

            <Text style={styles.label}>
              Źródło odczytu
            </Text>

            <Text style={styles.value}>
              {result.source === 'camera'
                ? 'Aparat'
                : 'Wprowadzanie ręczne'}
            </Text>

            <Text style={styles.label}>
              Czas odczytu
            </Text>

            <Text style={styles.value}>
              {parseUtcDate(
                result.scannedAtUtc,
              ).toLocaleString('pl-PL')}
            </Text>
          </View>

          <WarehouseLookupPanel
            key={scanSequence}
            token={token}
            code={result.code}
            onOpen={onOpenResult}
            onSessionInvalid={onSessionInvalid}
          />

          <Pressable
            accessibilityRole="button"
            onPress={openScanner}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Skanuj ponownie
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={clearResult}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              Wyczyść wynik
            </Text>
          </Pressable>
        </>
      )}

      {!cameraOpen && (
        <View style={styles.card}>
          <Text style={styles.title}>
            Wprowadzanie ręczne
          </Text>

          <Text style={styles.description}>
            Wpisz kod lub użyj zewnętrznego
            czytnika kodów kreskowych.
          </Text>

          <TextInput
            accessibilityLabel="Kod magazynowy"
            style={styles.input}
            placeholder="Kod magazynowy"
            placeholderTextColor={
              colors.textSecondary
            }
            value={manualCode}
            onChangeText={value => {
              setManualCode(value)
              setErrorMessage('')
            }}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={MAX_BARCODE_LENGTH}
            returnKeyType="go"
            onSubmitEditing={event => {
              handleManualCode(
                event.nativeEvent.text,
              )
            }}
          />

          {!!errorMessage && (
            <Text
              accessibilityLiveRegion="polite"
              style={styles.error}
            >
              {errorMessage}
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              handleManualCode(manualCode)
            }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Zatwierdź kod
            </Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.footer}>
        Rozpoznawanie kodu nie powoduje
        zmian w stanie magazynowym.
      </Text>
    </ScrollView>
  )
}
