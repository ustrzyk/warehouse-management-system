import {
  Pressable,
  Text,
  View,
} from 'react-native'

import type {
  WarehouseOrderDetails,
} from '../types/warehouseOrders'

import {
  calculatePickingSummary,
  formatPickingDuration,
} from '../utils/pickingSummary'

import {
  calculatePickingProgress,
} from '../utils/pickingProgress'

import {
  parseUtcDate,
} from '../utils/utcDate'

import { styles }
  from '../styles/PickingCompletionPanel.styles'

type Props = {
  details: WarehouseOrderDetails
  onNextOrder: () => void
  onRefresh: () => void
}

// Formatuję ilość po polsku, z maksymalnie trzema miejscami po przecinku.
function formatQuantity(
  quantity: number,
): string {
  return quantity.toLocaleString('pl-PL', {
    maximumFractionDigits: 3,
  })
}

type MetricProps = {
  label: string
  value: string
}

// Mały kafelek z jedną liczbą w siatce podsumowania.
function Metric({
  label,
  value,
}: MetricProps) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>
        {value}
      </Text>

      <Text style={styles.metricLabel}>
        {label}
      </Text>
    </View>
  )
}

// Podsumowanie po zakończonej kompletacji albo wysyłce zamówienia.
export default function PickingCompletionPanel({
  details,
  onNextOrder,
  onRefresh,
}: Props) {
  const { order, items, picks } = details

  // Liczę statystyki i postęp na podstawie pozycji oraz historii pobrań.
  const summary =
    calculatePickingSummary(details)

  const progress =
    calculatePickingProgress(items, picks)

  const shipped =
    order.status === 'Shipped'

  const completed =
    order.status === 'Completed' ||
    shipped

  // Panel pokazuję tylko dla zamówień zakończonych lub wysłanych.
  if (!completed) {
    return null
  }

  // Status jest końcowy, a pobrania się nie zgadzają: ostrzegam i proszę o odświeżenie.
  if (!summary.isFullyPicked) {
    return (
      <View style={styles.warningBox}>
        <Text style={styles.warningTitle}>
          Niezgodność danych zamówienia
        </Text>

        <Text style={styles.warningText}>
          Status wskazuje na zakończenie
          zamówienia, ale historia pobrań
          nie potwierdza wszystkich
          wymaganych ilości.
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={onRefresh}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryText}>
            Odśwież dane zamówienia
          </Text>
        </Pressable>
      </View>
    )
  }

  return (
    <>
      <View style={styles.successCard}>
        <View style={styles.successIconBox}>
          <Text style={styles.successIcon}>
            ✓
          </Text>
        </View>

        <Text style={styles.successTitle}>
          {shipped
            ? 'Zamówienie wysłane'
            : 'Kompletacja zakończona'}
        </Text>

        <Text style={styles.orderNumber}>
          {order.number}
        </Text>

        <Text style={styles.successText}>
          Wszystkie wymagane produkty
          zostały pobrane.
        </Text>

        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: summary.percentage,
          }}
          style={styles.progressTrack}
        >
          <View
            style={[
              styles.progressFill,
              {
                width:
                  `${summary.percentage}%`,
              },
            ]}
          />
        </View>

        <Text style={styles.percentage}>
          {summary.percentage}%
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>
          Podsumowanie kompletacji
        </Text>

        <View style={styles.metricsGrid}>
          <Metric
            label="Ukończone pozycje"
            value={
              `${summary.completedItems}` +
              `/${summary.totalItems}`
            }
          />

          <Metric
            label="Operacje pobrania"
            value={String(
              summary.operationCount,
            )}
          />

          <Metric
            label="Palety źródłowe"
            value={String(
              summary.sourcePalletCount,
            )}
          />

          <Metric
            label="Czas od zwolnienia"
            value={formatPickingDuration(
              summary.durationSeconds,
            )}
          />
        </View>

        <View style={styles.divider} />

        <Text style={styles.label}>
          Magazyn
        </Text>

        <Text style={styles.value}>
          {order.warehouseCode}
        </Text>

        <Text style={styles.label}>
          Klient
        </Text>

        <Text style={styles.value}>
          {order.customerName ?? 'Nie podano'}
        </Text>

        <Text style={styles.label}>
          Zwolniono do kompletacji
        </Text>

        <Text style={styles.value}>
          {order.releasedAtUtc
            ? parseUtcDate(
                order.releasedAtUtc,
              ).toLocaleString('pl-PL')
            : 'Brak danych'}
        </Text>

        <Text style={styles.label}>
          Zakończono kompletację
        </Text>

        <Text style={styles.value}>
          {order.completedAtUtc
            ? parseUtcDate(
                order.completedAtUtc,
              ).toLocaleString('pl-PL')
            : 'Brak danych'}
        </Text>

        {shipped && (
          <>
            <Text style={styles.label}>
              Wysłano zamówienie
            </Text>

            <Text style={styles.value}>
              {order.shippedAtUtc
                ? parseUtcDate(
                    order.shippedAtUtc,
                  ).toLocaleString('pl-PL')
                : 'Brak danych'}
            </Text>
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>
          Skompletowane produkty
        </Text>

        {progress.items.map(line => (
          <View
            key={line.item.id}
            style={styles.productCard}
          >
            <View style={styles.productHeader}>
              <Text style={styles.productCheck}>
                ✓
              </Text>

              <View style={styles.productInfo}>
                <Text style={styles.productCode}>
                  {line.item.productCode}
                </Text>

                <Text style={styles.description}>
                  {line.item.productName}
                </Text>
              </View>
            </View>

            <Text style={styles.description}>
              Wymagana partia: {
                line.item.batchNumber ??
                  'Dowolna'
              }
            </Text>

            <View style={styles.quantityRow}>
              <Text style={styles.label}>
                Pobrano / zamówiono
              </Text>

              <Text style={styles.productQuantity}>
                {formatQuantity(
                  line.quantityPicked,
                )}
                {' / '}
                {formatQuantity(
                  line.quantityRequested,
                )}
              </Text>
            </View>

            <Text style={styles.successLabel}>
              Pozycja skompletowana
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>
          {shipped
            ? 'Proces wysyłki zakończony'
            : 'Gotowe do dalszego procesu wysyłki'}
        </Text>

        <Text style={styles.description}>
          {shipped
            ? 'Zamówienie zostało już wysłane.'
            : 'Kompletacja została zakończona. ' +
              'Dalsza obsługa wysyłki odbywa się ' +
              'w aplikacji webowej.'}
        </Text>

        <Text style={styles.description}>
          Wszystkie operacje pobrania
          zostały zapisane w historii
          systemu magazynowego.
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={onNextOrder}
        style={styles.button}
      >
        <Text style={styles.buttonText}>
          Wróć do listy zamówień
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={onRefresh}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryText}>
          Odśwież podsumowanie
        </Text>
      </Pressable>
    </>
  )
}
