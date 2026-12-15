import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import { colors } from '../theme/colors'

import type {
  WarehouseModule,
} from '../navigation/routes'

type Props = {
  module: WarehouseModule
  onPress: () => void
}

export default function DashboardTile({
  module,
  onPress,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={module.title}
      accessibilityHint={module.description}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: module.color,
          },
        ]}
      >
        <Text style={styles.icon}>
          {module.icon}
        </Text>
      </View>

      <Text style={styles.title}>
        {module.title}
      </Text>

      <Text style={styles.description}>
        {module.description}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  tile: {
    width: '48%',
    minHeight: 140,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    elevation: 2,
  },

  pressed: {
    opacity: 0.75,
    backgroundColor: colors.background,
  },

  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },

  icon: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.white,
  },

  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 5,
  },

  description: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
  },
})
