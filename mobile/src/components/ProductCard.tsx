import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import type {
  Product,
} from '../types/products'

import { colors } from '../theme/colors'

type Props = {
  product: Product
  onPress: () => void
}

export default function ProductCard({
  product,
  onPress,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        `${product.code}, ${product.name}`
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
            P
          </Text>
        </View>

        <View style={styles.heading}>
          <Text style={styles.code}>
            {product.code}
          </Text>

          <Text style={styles.name}>
            {product.name}
          </Text>
        </View>

        <Text style={styles.chevron}>
          ›
        </Text>
      </View>

      <View
        style={[
          styles.status,
          product.isActive
            ? styles.activeStatus
            : styles.inactiveStatus,
        ]}
      >
        <Text
          style={[
            styles.statusText,
            {
              color: product.isActive
                ? '#15803d'
                : '#475569',
            },
          ]}
        >
          {product.isActive
            ? 'Aktywny'
            : 'Nieaktywny'}
        </Text>
      </View>

      <View style={styles.divider} />

      <Text style={styles.label}>
        Kod EAN
      </Text>

      <Text style={styles.value}>
        {product.ean ?? 'Brak kodu EAN'}
      </Text>

      <Text style={styles.label}>
        Kategoria
      </Text>

      <Text style={styles.value}>
        {product.productCategoryName}
      </Text>

      <Text style={styles.label}>
        Jednostka miary
      </Text>

      <Text style={styles.value}>
        {product.unitOfMeasureName}
        {' ('}
        {product.unitOfMeasureSymbol}
        {')'}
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
    backgroundColor: '#ccfbf1',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  icon: {
    fontSize: 20,
    color: '#0d9488',
    fontWeight: '800',
  },

  heading: {
    flex: 1,
  },

  code: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },

  name: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
    marginTop: 4,
  },

  chevron: {
    fontSize: 28,
    color: colors.primary,
  },

  status: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },

  activeStatus: {
    backgroundColor: '#dcfce7',
  },

  inactiveStatus: {
    backgroundColor: '#e2e8f0',
  },

  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 5,
  },

  label: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  value: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
  },
})
