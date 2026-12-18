import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  AppState,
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

import { styles } from '../styles/BarcodeScanner.styles'

import { useBackInterceptor } from '../navigation/backInterceptor'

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
  const [
    permission,
    requestPermission,
    getPermission,
  ] = useCameraPermissions()

  useEffect(() => {
    const subscription =
      AppState.addEventListener(
        'change',
        state => {
          if (state === 'active') {
            getPermission().catch(() => {
              // Keep the last known permission state.
            })
          }
        },
      )

    return () => {
      subscription.remove()
    }
  }, [getPermission])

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

  useBackInterceptor(true, onCancel)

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
