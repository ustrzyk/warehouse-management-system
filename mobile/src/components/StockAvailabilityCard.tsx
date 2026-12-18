import {
  Text,
  View,
} from 'react-native'

import type {
  StockAvailability,
} from '../types/stock'

import { styles }
  from '../styles/StockAvailabilityCard.styles'

// Opisuję dane przekazywane do widoku stanów magazynowych.
type Props = {
  availability: StockAvailability
}

// Formatuję stanów magazynowych.
function formatQuantity(
  quantity: number,
): string {
  return quantity.toLocaleString('pl-PL', {
    maximumFractionDigits: 3,
  })
}

// Obsługuję stan magazynowy.
export default function StockAvailabilityCard({
  availability,
}: Props) {
  const {
    physicalQuantity,
    outstandingQuantity,
    freeQuantity,
    unitSymbol,
  } = availability

  const shortage = freeQuantity < 0

  const noFreeStock = freeQuantity === 0

  const reservedPercentage =
    physicalQuantity > 0
      ? Math.min(
          100,
          outstandingQuantity /
            physicalQuantity * 100,
        )
      : 0

  const freePercentage =
    physicalQuantity > 0
      ? Math.max(
          0,
          100 - reservedPercentage,
        )
      : 0

  return (
    <View style={styles.card}>
      <Text style={styles.productCode}>
        {availability.productCode}
      </Text>

      <Text style={styles.productName}>
        {availability.productName}
      </Text>

      <View style={styles.warehouseBox}>
        <Text style={styles.label}>
          Magazyn
        </Text>

        <Text style={styles.warehouseCode}>
          {availability.warehouseCode}
        </Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.metrics}>
        <View
          style={[
            styles.metric,
            styles.physicalMetric,
          ]}
        >
          <Text style={styles.metricLabel}>
            Fizycznie
          </Text>

          <Text
            style={[
              styles.metricValue,
              styles.physicalValue,
            ]}
          >
            {formatQuantity(
              physicalQuantity,
            )}
          </Text>

          <Text style={styles.unit}>
            {unitSymbol}
          </Text>
        </View>

        <View
          style={[
            styles.metric,
            styles.reservedMetric,
          ]}
        >
          <Text style={styles.metricLabel}>
            Rezerwacje
          </Text>

          <Text
            style={[
              styles.metricValue,
              styles.reservedValue,
            ]}
          >
            {formatQuantity(
              outstandingQuantity,
            )}
          </Text>

          <Text style={styles.unit}>
            {unitSymbol}
          </Text>
        </View>

        <View
          style={[
            styles.metric,
            shortage
              ? styles.shortageMetric
              : styles.freeMetric,
          ]}
        >
          <Text style={styles.metricLabel}>
            Wolny zapas
          </Text>

          <Text
            style={[
              styles.metricValue,
              shortage
                ? styles.shortageValue
                : styles.freeValue,
            ]}
          >
            {formatQuantity(freeQuantity)}
          </Text>

          <Text style={styles.unit}>
            {unitSymbol}
          </Text>
        </View>
      </View>

      {physicalQuantity > 0 && (
        <>
          <View style={styles.stockBar}>
            <View
              style={[
                styles.reservedBar,
                {
                  width:
                    `${reservedPercentage}%`,
                },
              ]}
            />

            <View
              style={[
                styles.freeBar,
                {
                  width:
                    `${freePercentage}%`,
                },
              ]}
            />
          </View>

          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  styles.reservedBar,
                ]}
              />

              <Text style={styles.label}>
                Rezerwacje
              </Text>
            </View>

            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  styles.freeBar,
                ]}
              />

              <Text style={styles.label}>
                Wolne
              </Text>
            </View>
          </View>
        </>
      )}

      <View
        style={[
          styles.statusBox,
          shortage
            ? styles.shortageBox
            : noFreeStock
              ? styles.warningBox
              : styles.successBox,
        ]}
      >
        <Text
          style={[
            styles.statusText,
            shortage
              ? styles.shortageValue
              : noFreeStock
                ? styles.reservedValue
                : styles.freeValue,
          ]}
        >
          {shortage
            ? `Niedobór: ${formatQuantity(
                Math.abs(freeQuantity),
              )} ${unitSymbol}`
            : noFreeStock
              ? 'Brak wolnego zapasu'
              : '✓ Dostępny wolny zapas'}
        </Text>
      </View>
    </View>
  )
}
