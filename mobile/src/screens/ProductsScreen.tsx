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
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'

import {
  getProducts,
  getProduct,
} from '../api/productsApi'

import { ApiError } from '../api/apiError'

import BarcodeScanner
  from '../components/BarcodeScanner'

import ProductCard
  from '../components/ProductCard'

import type {
  Product,
} from '../types/products'

import type {
  PagedResult,
} from '../types/common'

import type {
  ScanResult,
} from '../types/scanner'

import {
  normalizeBarcode,
  validateBarcode,
  isSameEan,
} from '../utils/barcodeValidation'

import { useBackInterceptor } from '../navigation/backInterceptor'

import { styles } from '../styles/ProductsScreen.styles'
import { colors } from '../theme/colors'

type Props = {
  token: string
  onSessionInvalid: () => void
  initialId?: number
  initialCode?: string
}

// Rozmiar strony przy pobieraniu katalogu produktów.
const PAGE_SIZE = 20

// Przeglądam katalog produktów: wyszukiwanie, skanowanie EAN, filtr aktywnych i szczegóły.
export default function ProductsScreen({
  token,
  onSessionInvalid,
  initialId,
  initialCode = '',
}: Props) {
  const [search, setSearch] =
    useState(initialCode)

  const [activeSearch, setActiveSearch] =
    useState(initialCode)

  // Przy wejściu na konkretny produkt nie filtruję po aktywności, żeby go nie ukryć.
  const [onlyActive, setOnlyActive] =
    useState(initialId === undefined)

  const [cameraOpen, setCameraOpen] =
    useState(false)

  const [result, setResult] =
    useState<PagedResult<Product> | null>(
      null,
    )

  const [details, setDetails] =
    useState<Product | null>(null)

  const [isLoading, setIsLoading] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  // Jedno aktywne żądanie naraz – każde nowe anuluje poprzednie.
  const requestRef =
    useRef<AbortController | null>(null)

  // Odwołuję się do najnowszego callbacku sesji bez dokładania go do zależności.
  const invalidSessionRef =
    useRef(onSessionInvalid)

  useEffect(() => {
    invalidSessionRef.current =
      onSessionInvalid
  }, [onSessionInvalid])

  // Startuję nowe żądanie: anuluję stare, czyszczę błąd i pokazuję ładowanie.
  const beginRequest = useCallback(() => {
    requestRef.current?.abort()

    const controller = new AbortController()

    requestRef.current = controller

    setIsLoading(true)
    setErrorMessage('')

    return controller
  }, [])

  // Kończę ładowanie, o ile w międzyczasie nie ruszyło nowsze żądanie.
  const finishRequest = useCallback(
    (controller: AbortController) => {
      if (
        requestRef.current === controller
      ) {
        requestRef.current = null
        setIsLoading(false)
      }
    },
    [],
  )

  // Mapuję błędy API na komunikaty, a przy 401 zgłaszam nieważną sesję.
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
            'Nie znaleziono produktu.',
          )
          return
        }

        setErrorMessage(error.message)
        return
      }

      setErrorMessage(
        'Nie udało się pobrać produktów.',
      )
    },
    [],
  )

  // Pobieram stronę produktów posortowaną po nazwie, opcjonalnie tylko aktywne.
  const loadPage = useCallback(
    async (
      query: string,
      page = 1,
      activeOnly = true,
      openExactMatch = false,
    ) => {
      const controller = beginRequest()

      setDetails(null)
      setResult(null)
      setActiveSearch(query)

      try {
        const response = await getProducts(
          token,
          {
            search: query,
            page,
            pageSize: PAGE_SIZE,
            isActive: activeOnly
              ? true
              : undefined,
            sortBy: 'name',
          },
          controller.signal,
        )

        if (controller.signal.aborted) {
          return
        }

        setResult(response)

        // Gdy jest jeden wynik zgodny co do kodu lub EAN, od razu otwieram jego szczegóły.
        if (
          openExactMatch &&
          response.totalCount === 1 &&
          response.items.length === 1
        ) {
          const product = response.items[0]

          const exactCode =
            product.code.toUpperCase() ===
            query.toUpperCase()

          const exactEan =
            isSameEan(product.ean, query)

          if (exactCode || exactEan) {
            const selected =
              await getProduct(
                token,
                product.id,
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

  // Pobieram pełne dane jednego produktu.
  const loadDetails = useCallback(
    async (id: number) => {
      const controller = beginRequest()

      setDetails(null)

      try {
        const product = await getProduct(
          token,
          id,
          controller.signal,
        )

        if (!controller.signal.aborted) {
          setDetails(product)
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

  // Po wejściu ładuję wskazany produkt albo pierwszą stronę katalogu; przy wyjściu anuluję.
  useEffect(() => {
    setSearch(initialCode)
    setOnlyActive(initialId === undefined)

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

  // Sprawdzam wpisany tekst lub kod i wyszukuję produkty od pierwszej strony.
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
        'Wyszukiwany tekst może mieć maksymalnie 100 znaków.',
      )
      return
    }

    Keyboard.dismiss()

    setSearch(code)
    setCameraOpen(false)

    void loadPage(
      code,
      1,
      onlyActive,
      Boolean(code),
    )
  }

  // Po zeskanowaniu zamykam kamerę i szukam produktu po odczytanym kodzie.
  function handleScan(scan: ScanResult) {
    setCameraOpen(false)
    submitSearch(scan.code)
  }

  // Zmiana filtra aktywnych odświeża listę dla bieżącej frazy.
  function handleActiveFilter(
    enabled: boolean,
  ) {
    Keyboard.dismiss()

    setOnlyActive(enabled)

    setCameraOpen(false)

    void loadPage(
      activeSearch,
      1,
      enabled,
    )
  }

  // Czyszczę wyszukiwanie, zachowując ustawiony filtr aktywnych.
  function clearSearch() {
    Keyboard.dismiss()

    setSearch('')
    setCameraOpen(false)

    void loadPage(
      '',
      1,
      onlyActive,
    )
  }

  // Wracam ze szczegółów do listy i doładowuję ją, gdy jej jeszcze nie mam.
  function returnToList() {
    setDetails(null)
    setErrorMessage('')

    if (!result) {
      void loadPage(
        activeSearch,
        1,
        onlyActive,
      )
    }
  }

  // Wstecz na szczegółach produktu cofa mnie do listy wyników.
  useBackInterceptor(
    details !== null && result !== null,
    returnToList,
  )

  // Wyliczam liczbę stron na podstawie łącznej liczby wyników.
  const totalPages = result
    ? Math.max(
        1,
        Math.ceil(
          result.totalCount /
          result.pageSize,
        ),
      )
    : 1

  const currentPage = result?.page ?? 1

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={
        styles.container
      }
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          Wyszukaj produkt
        </Text>

        <Text style={styles.description}>
          Wprowadź kod, nazwę lub EAN
          produktu albo zeskanuj etykietę.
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
              accessibilityLabel={
                'Kod, nazwa lub EAN produktu'
              }
              style={styles.input}
              placeholder="np. AGR-NPK-25"
              placeholderTextColor={
                colors.textSecondary
              }
              value={search}
              onChangeText={setSearch}
              maxLength={100}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              onSubmitEditing={event => {
                submitSearch(event.nativeEvent.text)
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

            <View style={styles.filterRow}>
              <Text style={styles.filterLabel}>
                Tylko aktywne produkty
              </Text>

              <Switch
                accessibilityLabel={
                  'Tylko aktywne produkty'
                }
                value={onlyActive}
                onValueChange={
                  handleActiveFilter
                }
                trackColor={{
                  false: '#cbd5e1',
                  true: '#93c5fd',
                }}
                thumbColor={
                  onlyActive
                    ? colors.primary
                    : '#f8fafc'
                }
              />
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={clearSearch}
              style={styles.linkButton}
            >
              <Text style={styles.secondaryText}>
                Wyczyść wyszukiwanie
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
            Pobieranie produktów...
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
              ‹ Wróć do listy produktów
            </Text>
          </Pressable>

          <View style={styles.card}>
            <Text style={styles.detailCode}>
              {details.code}
            </Text>

            <Text style={styles.productName}>
              {details.name}
            </Text>

            <Text
              style={[
                styles.statusText,
                {
                  color: details.isActive
                    ? colors.success
                    : colors.textSecondary,
                },
              ]}
            >
              {details.isActive
                ? '✓ Produkt aktywny'
                : 'Produkt nieaktywny'}
            </Text>

            <View style={styles.divider} />

            <Text style={styles.label}>
              Kod EAN
            </Text>

            <Text
              selectable
              style={styles.value}
            >
              {details.ean ?? 'Brak kodu EAN'}
            </Text>

            <Text style={styles.label}>
              Kategoria produktu
            </Text>

            <Text style={styles.value}>
              {details.productCategoryName}
            </Text>

            <Text style={styles.description}>
              Kod kategorii:{' '}
              {details.productCategoryCode}
            </Text>

            <View style={styles.divider} />

            <Text style={styles.label}>
              Jednostka miary
            </Text>

            <Text style={styles.value}>
              {details.unitOfMeasureName}
              {' ('}
              {details.unitOfMeasureSymbol}
              {')'}
            </Text>

            <Text style={styles.description}>
              Kod jednostki:{' '}
              {details.unitOfMeasureCode}
            </Text>

            <View style={styles.divider} />

            <Text style={styles.label}>
              Opis produktu
            </Text>

            <Text style={styles.description}>
              {details.description?.trim()
                || 'Brak opisu produktu.'}
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void loadDetails(details.id)
              }}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>
                Odśwież dane produktu
              </Text>
            </Pressable>
          </View>
        </>
      ) : result ? (
        <>
          <View style={styles.resultsHeader}>
            <Text style={styles.title}>
              {activeSearch
                ? 'Wyniki wyszukiwania'
                : 'Produkty'}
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
                Nie znaleziono produktów
                spełniających kryteria.
                Sprawdź kod lub zmień filtry.
              </Text>
            </View>
          ) : (
            result.items.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                onPress={() => {
                  void loadDetails(product.id)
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
                    onlyActive,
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
                    onlyActive,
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
            void loadPage(
              activeSearch,
              1,
              onlyActive,
            )
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            Spróbuj ponownie
          </Text>
        </Pressable>
      )}

      <Text style={styles.footer}>
        Katalog produktów systemu
        Warehouse Management System.
        Dane dostępne wyłącznie do odczytu.
      </Text>
    </ScrollView>
  )
}
