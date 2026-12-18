import {
  Pressable,
  Text,
  View,
} from 'react-native'

import type {
  LogisticUnit,
} from '../types/logisticUnits'

import {
  getLogisticUnitStatus,
} from '../utils/logisticUnitStatus'

import { styles } from '../styles/LogisticUnitCard.styles'

type Props = {
  unit: LogisticUnit
  onPress: () => void
}

// Karta palety na liście: kod, status, lokalizacja i sposób utworzenia.
export default function LogisticUnitCard({
  unit,
  onPress,
}: Props) {
  // Zamieniam status palety na etykietę i kolory plakietki.
  const status =
    getLogisticUnitStatus(unit.status)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Paleta ${unit.code}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.header}>
        <View style={styles.iconBox}>
          <Text style={styles.icon}>
            LE
          </Text>
        </View>

        <View style={styles.heading}>
          <Text style={styles.code}>
            {unit.code}
          </Text>

          <Text style={styles.subtitle}>
            Jednostka logistyczna
          </Text>
        </View>

        <Text style={styles.chevron}>
          ›
        </Text>
      </View>

      <View
        style={[
          styles.status,
          {
            backgroundColor:
              status.backgroundColor,
          },
        ]}
      >
        <Text
          style={[
            styles.statusText,
            { color: status.color },
          ]}
        >
          {status.label}
        </Text>
      </View>

      <View style={styles.divider} />

      <Text style={styles.label}>
        Lokalizacja
      </Text>

      <Text style={styles.value}>
        {unit.storageLocationCode
          ?? 'Brak lokalizacji'}
      </Text>

      <Text style={styles.label}>
        Sposób utworzenia
      </Text>

      <Text style={styles.value}>
        {unit.isGeneratedByGoodsReceipt
          ? 'Przyjęcie towaru'
          : 'Utworzona ręcznie'}
      </Text>
    </Pressable>
  )
}
