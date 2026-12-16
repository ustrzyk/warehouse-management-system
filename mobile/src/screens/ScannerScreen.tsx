import { useState } from 'react'

import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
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

import { colors } from '../theme/colors'

type Props = {
  token: string
  onOpenResult: (
    target: WarehouseLookupTarget,
  ) => void
  onSessionInvalid: () => void
}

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

  const [scanSequence, setScanSequence] =
    useState(0)

  function handleScan(
    scanResult: ScanResult,
  ) {
    setCameraOpen(false)
    setResult(scanResult)
    setErrorMessage('')
    setManualCode('')

    setScanSequence(previous => previous + 1)
  }

  function openScanner() {
    Keyboard.dismiss()

    setResult(null)
    setErrorMessage('')
    setCameraOpen(true)
  }

  function handleManualCode() {
    const code = normalizeBarcode(manualCode)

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
              {new Date(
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
            onSubmitEditing={handleManualCode}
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
            onPress={handleManualCode}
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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    padding: 16,
    gap: 16,
    paddingBottom: 24,
  },

  card: {
    padding: 18,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 14,
  },

  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },

  description: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.textSecondary,
  },

  button: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },

  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.text,
  },

  resultCard: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    backgroundColor: colors.surface,
    gap: 10,
  },

  success: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.success,
  },

  resultCode: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 6,
  },

  label: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  value: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
  },

  secondaryButton: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },

  error: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.danger,
  },

  footer: {
    textAlign: 'center',
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
})
