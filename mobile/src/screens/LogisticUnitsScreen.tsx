import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'

import {
  getLogisticUnits,
  getLogisticUnitDetails,
} from '../api/logisticUnitsApi'

import { ApiError } from '../api/apiError'

import BarcodeScanner
  from '../components/BarcodeScanner'

import LogisticUnitCard
  from '../components/LogisticUnitCard'

import type {
  LogisticUnit,
  LogisticUnitDetails,
} from '../types/logisticUnits'

import type {
  PagedResult,
} from '../types/common'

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

type Props = {
  token: string
  onSessionInvalid: () => void
  initialId?: number
  initialCode?: string
}

const PAGE_SIZE = 20

export default function LogisticUnitsScreen({
  token,
  onSessionInvalid,
  initialId,
  initialCode = '',
}: Props) {
  const [search, setSearch] =
    useState(initialCode)

  const [activeSearch, setActiveSearch] =
    useState('')

  const [cameraOpen, setCameraOpen] =
    useState(false)

  const [result, setResult] =
    useState<PagedResult<LogisticUnit> | null>(
      null,
    )

  const [details, setDetails] =
    useState<LogisticUnitDetails | null>(null)

  const [isLoading, setIsLoading] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const requestRef =
    useRef<AbortController | null>(null)

  const invalidSessionRef =
    useRef(onSessionInvalid)

  useEffect(() => {
    invalidSessionRef.current =
      onSessionInvalid
  }, [onSessionInvalid])

  const beginRequest = useCallback(() => {
    requestRef.current?.abort()

    const controller = new AbortController()

    requestRef.current = controller

    setIsLoading(true)
    setErrorMessage('')

    return controller
  }, [])

  const finishRequest = useCallback(
    (controller: AbortController) => {
      if (requestRef.current === controller) {
        requestRef.current = null
        setIsLoading(false)
      }
    },
    [],
  )

  const handleError = useCallback(
    (
      error: unknown,
      controller: AbortController,
    ) => {
      if (
        controller.signal.aborted ||
        requestRef.current !== controller
      ) {
        return
      }

      if (error instanceof ApiError) {
        if (error.status === 401) {
          invalidSessionRef.current()
          return
        }

        if (error.status === 403) {
          setErrorMessage(
            'Brak uprawnień do tej operacji.',
          )
          return
        }

        if (error.status === 404) {
          setErrorMessage(
            'Nie znaleziono wybranej palety.',
          )
          return
        }

        setErrorMessage(error.message)
        return
      }

      setErrorMessage(
        'Nie udało się pobrać danych.',
      )
    },
    [],
  )

  const loadPage = useCallback(
    async (
      query: string,
      page = 1,
      openExactMatch = false,
    ) => {
      const controller = beginRequest()

      setDetails(null)
      setResult(null)
      setActiveSearch(query)

      try {
        const response =
          await getLogisticUnits(
            token,
            {
              search: query,
              page,
              pageSize: PAGE_SIZE,
            },
            controller.signal,
          )

        if (controller.signal.aborted) {
          return
        }

        setResult(response)

        if (openExactMatch) {
          const matchingUnits =
            response.items.filter(
              unit =>
                unit.code.toUpperCase() ===
                query.toUpperCase(),
            )

          if (matchingUnits.length === 1) {
            const selected =
              await getLogisticUnitDetails(
                token,
                matchingUnits[0].id,
                controller.signal,
              )

            if (!controller.signal.aborted) {
              setDetails(selected)
            }
          }
        }
      } catch (error) {
        handleError(error, controller)
      } finally {
        finishRequest(controller)
      }
    },
    [
      token,
      beginRequest,
      finishRequest,
      handleError,
    ],
  )

  const loadDetails = useCallback(
    async (id: number) => {
      const controller = beginRequest()

      setDetails(null)

      try {
        const response =
          await getLogisticUnitDetails(
            token,
            id,
            controller.signal,
          )

        if (!controller.signal.aborted) {
          setDetails(response)
        }
      } catch (error) {
        handleError(error, controller)
      } finally {
        finishRequest(controller)
      }
    },
    [
      token,
      beginRequest,
      finishRequest,
      handleError,
    ],
  )

  useEffect(() => {
    setSearch(initialCode)

    if (initialId !== undefined) {
      setActiveSearch(initialCode)
      setResult(null)

      void loadDetails(initialId)
    } else {
      void loadPage('')
    }

    return () => {
      const controller = requestRef.current
      requestRef.current = null
      controller?.abort()
    }
  }, [
    initialId,
    initialCode,
    loadPage,
    loadDetails,
  ])

  function submitSearch(value: string) {
    const code = normalizeBarcode(value)

    if (code) {
      const validationError =
        validateBarcode(code)

      if (validationError) {
        setErrorMessage(validationError)
        return
      }
    }

    if (code.length > 100) {
      setErrorMessage(
        'Kod palety może mieć maksymalnie 100 znaków.',
      )
      return
    }

    Keyboard.dismiss()

    setSearch(code)
    setCameraOpen(false)

    void loadPage(code, 1, Boolean(code))
  }

  function handleScan(scan: ScanResult) {
    setCameraOpen(false)
    submitSearch(scan.code)
  }

  function clearSearch() {
    Keyboard.dismiss()

    setSearch('')
    setCameraOpen(false)

    void loadPage('')
  }

  function returnToList() {
    setDetails(null)
    setErrorMessage('')

    if (!result) {
      void loadPage(activeSearch)
    }
  }

  const totalPages = result
    ? Math.max(
        1,
        Math.ceil(
          result.totalCount / result.pageSize,
        ),
      )
    : 1

  const currentPage = result?.page ?? 1

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          Wyszukaj paletę
        </Text>

        <Text style={styles.description}>
          Wpisz kod palety lub zeskanuj
          etykietę magazynową.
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
              accessibilityLabel="Kod palety"
              style={styles.input}
              placeholder="np. LE-AG-0001"
              placeholderTextColor={
                colors.textSecondary
              }
              value={search}
              onChangeText={setSearch}
              maxLength={100}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              onSubmitEditing={() => {
                submitSearch(search)
              }}
            />

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  submitSearch(search)
                }}
                style={[
                  styles.button,
                  styles.flexButton,
                ]}
              >
                <Text style={styles.buttonText}>
                  Wyszukaj
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  Keyboard.dismiss()
                  setCameraOpen(true)
                }}
                style={[
                  styles.secondaryButton,
                  styles.flexButton,
                ]}
              >
                <Text style={styles.secondaryText}>
                  Skanuj kod
                </Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={clearSearch}
              style={styles.linkButton}
            >
              <Text style={styles.secondaryText}>
                Pokaż wszystkie palety
              </Text>
            </Pressable>
          </>
        )}
      </View>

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

      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator
            size="large"
            color={colors.primary}
          />

          <Text style={styles.description}>
            Pobieranie danych magazynowych...
          </Text>
        </View>
      ) : details ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={returnToList}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>
              ‹ Wróć do listy palet
            </Text>
          </Pressable>

          <View style={styles.card}>
            <Text style={styles.detailCode}>
              {details.unit.code}
            </Text>

            <Text
              style={[
                styles.statusText,
                {
                  color: getLogisticUnitStatus(
                    details.unit.status,
                  ).color,
                },
              ]}
            >
              {getLogisticUnitStatus(
                details.unit.status,
              ).label}
            </Text>

            <View style={styles.divider} />

            <Text style={styles.label}>
              Lokalizacja
            </Text>

            <Text style={styles.value}>
              {details.unit.storageLocationCode
                ?? 'Brak lokalizacji'}
            </Text>

            <Text style={styles.label}>
              Data utworzenia
            </Text>

            <Text style={styles.value}>
              {new Date(
                details.unit.createdAtUtc,
              ).toLocaleString('pl-PL')}
            </Text>

            <Text style={styles.label}>
              Sposób utworzenia
            </Text>

            <Text style={styles.value}>
              {details.unit
                .isGeneratedByGoodsReceipt
                ? 'Przyjęcie towaru'
                : 'Utworzona ręcznie'}
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void loadDetails(
                  details.unit.id,
                )
              }}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                Odśwież dane palety
              </Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>
              Zawartość palety
            </Text>

            <Text style={styles.description}>
              Liczba pozycji: {details.items.length}
            </Text>

            {details.items.length === 0 ? (
              <Text style={styles.description}>
                Paleta nie zawiera produktów.
              </Text>
            ) : (
              details.items.map(item => (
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
                    Numer partii
                  </Text>

                  <Text style={styles.value}>
                    {item.batchNumber ?? 'Brak partii'}
                  </Text>

                  <View style={styles.divider} />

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
          </View>
        </>
      ) : result ? (
        <>
          <View style={styles.resultsHeader}>
            <Text style={styles.title}>
              {activeSearch
                ? 'Wyniki wyszukiwania'
                : 'Palety'}
            </Text>

            <Text style={styles.description}>
              Znaleziono: {result.totalCount}
            </Text>
          </View>

          {result.items.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.title}>
                Brak wyników
              </Text>

              <Text style={styles.description}>
                Nie znaleziono palety.
                Sprawdź wprowadzony kod.
              </Text>
            </View>
          ) : (
            result.items.map(unit => (
              <LogisticUnitCard
                key={unit.id}
                unit={unit}
                onPress={() => {
                  void loadDetails(unit.id)
                }}
              />
            ))
          )}

          {totalPages > 1 && (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                disabled={currentPage <= 1}
                onPress={() => {
                  void loadPage(
                    activeSearch,
                    currentPage - 1,
                  )
                }}
                style={[
                  styles.pageButton,
                  currentPage <= 1 &&
                    styles.disabled,
                ]}
              >
                <Text style={styles.secondaryText}>
                  ‹ Wstecz
                </Text>
              </Pressable>

              <Text style={styles.description}>
                {currentPage} / {totalPages}
              </Text>

              <Pressable
                accessibilityRole="button"
                disabled={
                  currentPage >= totalPages
                }
                onPress={() => {
                  void loadPage(
                    activeSearch,
                    currentPage + 1,
                  )
                }}
                style={[
                  styles.pageButton,
                  currentPage >= totalPages &&
                    styles.disabled,
                ]}
              >
                <Text style={styles.secondaryText}>
                  Dalej ›
                </Text>
              </Pressable>
            </View>
          )}
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void loadPage(activeSearch)
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            Spróbuj ponownie
          </Text>
        </Pressable>
      )}

      <Text style={styles.footer}>
        Dane pobierane z systemu magazynowego.
        Ten ekran nie zmienia stanu zapasów.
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
    paddingBottom: 24,
    gap: 14,
  },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },

  title: {
    fontSize: 18,
    color: colors.text,
    fontWeight: '700',
  },

  description: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },

  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 16,
  },

  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },

  flexButton: {
    flex: 1,
  },

  button: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  buttonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14,
  },

  secondaryButton: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },

  linkButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loading: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 12,
  },

  errorBox: {
    padding: 14,
    backgroundColor: '#fef2f2',
    borderRadius: 10,
  },

  errorText: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 20,
  },

  resultsHeader: {
    gap: 5,
    marginTop: 6,
  },

  detailCode: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.text,
  },

  statusText: {
    fontSize: 14,
    fontWeight: '700',
  },

  label: {
    color: colors.textSecondary,
    fontSize: 12,
  },

  value: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },

  itemCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.background,
    gap: 8,
  },

  productCode: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },

  productName: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },

  quantityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  quantity: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },

  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  pageButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },

  disabled: {
    opacity: 0.4,
  },

  footer: {
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
  },
})
