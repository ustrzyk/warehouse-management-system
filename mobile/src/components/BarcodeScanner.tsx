import {
  useRef,
  useState,
} from 'react'

import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import {
  CameraView,
  useCameraPermissions,
} from 'expo-camera'

import type {
  BarcodeScanningResult,
  BarcodeSettings,
} from 'expo-camera'

import {
  normalizeBarcode,
  validateBarcode,
} from '../utils/barcodeValidation'

import type {
  ScanResult,
} from '../types/scanner'

import { colors } from '../theme/colors'

type Props = {
  onScan: (result: ScanResult) => void
  onCancel: () => void
}

const barcodeSettings: BarcodeSettings = {
  barcodeTypes: [
    'ean13',
    'ean8',
    'upc_a',
    'upc_e',
    'code128',
    'code39',
    'code93',
    'itf14',
    'qr',
    'datamatrix',
  ],
}

export default function BarcodeScanner({
  onScan,
  onCancel,
}: Props) {
  const [permission, requestPermission] =
    useCameraPermissions()

  const [torchEnabled, setTorchEnabled] =
    useState(false)

  const [locked, setLocked] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const [cameraFailed, setCameraFailed] =
    useState(false)

  const [isRequesting, setIsRequesting] =
    useState(false)

  const scanLockRef = useRef(false)

  async function handlePermission() {
    if (isRequesting) {
      return
    }

    setIsRequesting(true)
    setErrorMessage('')

    try {
      await requestPermission()
    } catch {
      setErrorMessage(
        'Nie udało się uzyskać dostępu do aparatu.',
      )
    } finally {
      setIsRequesting(false)
    }
  }

  async function openSettings() {
    try {
      await Linking.openSettings()
    } catch {
      setErrorMessage(
        'Nie udało się otworzyć ustawień urządzenia.',
      )
    }
  }

  function handleBarcodeScanned(
    result: BarcodeScanningResult,
  ) {
    if (scanLockRef.current) {
      return
    }

    scanLockRef.current = true
    setLocked(true)
    setTorchEnabled(false)

    const code = normalizeBarcode(result.data)

    const validationError =
      validateBarcode(code)

    if (validationError) {
      setErrorMessage(validationError)
      return
    }

    setErrorMessage('')

    onScan({
      code,
      format: result.type,
      source: 'camera',
      scannedAtUtc: new Date().toISOString(),
    })
  }

  function resetScanner() {
    scanLockRef.current = false

    setLocked(false)
    setErrorMessage('')
    setCameraFailed(false)
    setTorchEnabled(false)
  }

  return (
    <View style={styles.container}>
      {!permission ? (
        <Text style={styles.description}>
          Sprawdzanie dostępu do aparatu...
        </Text>
      ) : !permission.granted ? (
        <View style={styles.permissionBox}>
          <Text style={styles.title}>
            Dostęp do aparatu
          </Text>

          <Text style={styles.description}>
            Zezwól na dostęp do aparatu,
            aby skanować kody magazynowe.
          </Text>

          {permission.canAskAgain ? (
            <Pressable
              accessibilityRole="button"
              disabled={isRequesting}
              onPress={() => {
                void handlePermission()
              }}
              style={styles.button}
            >
              <Text style={styles.buttonText}>
                {isRequesting
                  ? 'Oczekiwanie...'
                  : 'Zezwól na dostęp'}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void openSettings()
              }}
              style={styles.button}
            >
              <Text style={styles.buttonText}>
                Otwórz ustawienia
              </Text>
            </Pressable>
          )}
        </View>
      ) : cameraFailed || locked ? (
        <View style={styles.permissionBox}>
          <Text style={styles.description}>
            {cameraFailed
              ? 'Aparat jest niedostępny.'
              : 'Skanowanie zatrzymane.'}
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={resetScanner}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Spróbuj ponownie
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.cameraContainer}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchEnabled}
              barcodeScannerSettings={
                barcodeSettings
              }
              onBarcodeScanned={
                handleBarcodeScanned
              }
              onMountError={() => {
                setTorchEnabled(false)
                setCameraFailed(true)
                setErrorMessage(
                  'Nie udało się uruchomić aparatu.',
                )
              }}
            />

            <View
              pointerEvents="none"
              style={styles.overlay}
            >
              <View style={styles.scanFrame}>
                <View style={styles.scanLine} />
              </View>
            </View>

            <View style={styles.cameraHint}>
              <Text style={styles.cameraHintText}>
                Umieść kod w polu skanowania
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setTorchEnabled(
                previous => !previous,
              )
            }}
            style={styles.torchButton}
          >
            <Text style={styles.secondaryText}>
              {torchEnabled
                ? 'Wyłącz latarkę'
                : 'Włącz latarkę'}
            </Text>
          </Pressable>
        </>
      )}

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
        onPress={onCancel}
        style={styles.cancelButton}
      >
        <Text style={styles.secondaryText}>
          Zamknij aparat
        </Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },

  cameraContainer: {
    height: 280,
    borderRadius: 16,
    backgroundColor: '#111827',
    overflow: 'hidden',
  },

  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scanFrame: {
    width: '82%',
    height: 140,
    borderWidth: 3,
    borderColor: '#4ade80',
    borderRadius: 12,
    justifyContent: 'center',
  },

  scanLine: {
    height: 2,
    backgroundColor: '#ef4444',
    marginHorizontal: 8,
  },

  cameraHint: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#00000099',
  },

  cameraHintText: {
    color: colors.white,
    fontSize: 12,
    textAlign: 'center',
  },

  permissionBox: {
    padding: 16,
    backgroundColor: colors.background,
    borderRadius: 12,
    gap: 12,
  },

  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },

  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },

  button: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },

  buttonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },

  torchButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },

  error: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 20,
  },
})
