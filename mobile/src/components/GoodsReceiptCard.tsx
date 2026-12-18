import {
  Pressable,
  Text,
  View,
} from 'react-native'

import type {
  GoodsReceipt,
} from '../types/goodsReceipts'

import {
  getGoodsReceiptStatus,
} from '../utils/goodsReceiptStatus'

import { parseUtcDate } from '../utils/utcDate'

import { styles }
  from '../styles/GoodsReceiptCard.styles'

type Props = {
  receipt: GoodsReceipt
  onPress: () => void
}

// Karta przyjęcia na liście: numer, status, magazyn, dostawca i data utworzenia.
export default function GoodsReceiptCard({
  receipt,
  onPress,
}: Props) {
  // Tłumaczę kod statusu na etykietę i kolory plakietki.
  const status =
    getGoodsReceiptStatus(receipt.status)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        `Przyjęcie ${receipt.number}`
      }
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.header}>
        <View style={styles.iconBox}>
          <Text style={styles.icon}>
            ↓
          </Text>
        </View>

        <View style={styles.heading}>
          <Text style={styles.number}>
            {receipt.number}
          </Text>

          <Text style={styles.subtitle}>
            Przyjęcie towaru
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
        Magazyn
      </Text>

      <Text style={styles.value}>
        {receipt.warehouseCode}
      </Text>

      <Text style={styles.label}>
        Dostawca
      </Text>

      <Text style={styles.value}>
        {receipt.supplierName
          ?? 'Nie podano dostawcy'}
      </Text>

      <Text style={styles.label}>
        Data utworzenia
      </Text>

      <Text style={styles.value}>
        {parseUtcDate(
          receipt.createdAtUtc,
        ).toLocaleString('pl-PL')}
      </Text>

      {receipt.logisticUnitId !== null && (
        <Text style={styles.generated}>
          ✓ Wygenerowano paletę
        </Text>
      )}
    </Pressable>
  )
}
