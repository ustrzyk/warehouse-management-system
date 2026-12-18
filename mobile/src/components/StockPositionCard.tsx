import {
  Text,
  View,
} from 'react-native'

import type {
  StockPosition,
} from '../types/stock'

import { styles }
  from '../styles/StockPositionCard.styles'

// Opisuję dane przekazywane do widoku stanów magazynowych.
type Props = {
  position: StockPosition
}

// Obsługuję stan magazynowy.
export default function StockPositionCard({
  position,
}: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.productInfo}>
          <Text style={styles.productCode}>
            {position.productCode}
          </Text>

          <Text style={styles.productName}>
            {position.productName}
          </Text>
        </View>

        <View style={styles.quantityBox}>
          <Text style={styles.quantity}>
            {position.quantity.toLocaleString(
              'pl-PL',
              {
                maximumFractionDigits: 3,
              },
            )}
          </Text>

          <Text style={styles.unit}>
            {position.unitSymbol}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <Text style={styles.label}>
        Numer partii
      </Text>

      <Text style={styles.value}>
        {position.batchNumber ?? 'Bez partii'}
      </Text>

      <Text style={styles.label}>
        Data ważności
      </Text>

      <Text style={styles.value}>
        {position.expirationDate ?? 'Nie określono'}
      </Text>

      <View style={styles.locationBox}>
        <Text style={styles.sectionTitle}>
          Miejsce składowania
        </Text>

        <Text style={styles.label}>
          Magazyn
        </Text>

        <Text style={styles.value}>
          {position.warehouseCode}
        </Text>

        <Text style={styles.label}>
          Strefa
        </Text>

        <Text style={styles.value}>
          {position.zoneCode}
        </Text>

        <Text style={styles.label}>
          Lokalizacja
        </Text>

        <Text
          selectable
          style={styles.locationCode}
        >
          {position.locationCode}
        </Text>
      </View>

      <Text style={styles.label}>
        Jednostka logistyczna
      </Text>

      <Text
        selectable
        style={styles.palletCode}
      >
        {position.logisticUnitCode}
      </Text>

      <View style={styles.statusBox}>
        <Text style={styles.statusText}>
          ✓ Towar znajduje się w magazynie
        </Text>
      </View>
    </View>
  )
}
