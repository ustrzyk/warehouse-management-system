import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import type {
  LogisticUnit,
} from '../types/logisticUnits'

import {
  getLogisticUnitStatus,
} from '../utils/logisticUnitStatus'

import { colors } from '../theme/colors'

type Props = {
  unit: LogisticUnit
  onPress: () => void
}

export default function LogisticUnitCard({
  unit,
  onPress,
}: Props) {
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

const styles = StyleSheet.create({
  card: {
    padding: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    gap: 8,
    elevation: 1,
  },

  pressed: {
    backgroundColor: '#eff6ff',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  iconBox: {
    width: 44,
    height: 44,
    backgroundColor: '#dbeafe',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  icon: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '800',
  },

  heading: {
    flex: 1,
  },

  code: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },

  subtitle: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },

  chevron: {
    color: colors.primary,
    fontSize: 28,
  },

  status: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },

  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 6,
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
})
