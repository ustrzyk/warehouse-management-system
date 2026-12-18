import {
  Pressable,
  Text,
  View,
} from 'react-native'

import type {
  Product,
} from '../types/products'

import { styles } from '../styles/ProductCard.styles'

// Opisuję dane przekazywane do widoku produktów i partii.
type Props = {
  product: Product
  onPress: () => void
}

// Obsługuję produkt.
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
