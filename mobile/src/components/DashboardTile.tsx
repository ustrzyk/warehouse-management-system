import {
  Pressable,
  Text,
  View,
} from 'react-native'

import type {
  WarehouseModule,
} from '../navigation/routes'

import { styles } from '../styles/DashboardTile.styles'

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
