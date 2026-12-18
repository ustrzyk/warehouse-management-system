import { useState } from 'react'

import {
  Pressable,
  Text,
  View,
} from 'react-native'

import StockScreen
  from './StockScreen'

import StockAvailabilityScreen
  from './StockAvailabilityScreen'

import { styles }
  from '../styles/StockModuleScreen.styles'

type Props = {
  token: string
  onSessionInvalid: () => void
}

// Dwa widoki modułu stanów: fizyczne pozycje i dostępność produktów.
type StockView =
  | 'positions'
  | 'availability'

const tabs: readonly {
  value: StockView
  label: string
}[] = [
  {
    value: 'positions',
    label: 'Stan fizyczny',
  },
  {
    value: 'availability',
    label: 'Dostępność',
  },
]

// Przełączam zakładki i renderuję wybrany widok stanów magazynowych.
export default function StockModuleScreen({
  token,
  onSessionInvalid,
}: Props) {
  const [activeView, setActiveView] =
    useState<StockView>('positions')

  return (
    <View style={styles.screen}>
      <View style={styles.tabs}>
        {tabs.map(tab => {
          const selected =
            activeView === tab.value

          return (
            <Pressable
              key={tab.value}
              accessibilityRole="tab"
              accessibilityState={{
                selected,
              }}
              onPress={() => {
                setActiveView(tab.value)
              }}
              style={[
                styles.tab,
                selected &&
                  styles.tabSelected,
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  selected &&
                    styles.tabSelectedText,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <View style={styles.content}>
        {activeView === 'positions' ? (
          <StockScreen
            token={token}
            onSessionInvalid={
              onSessionInvalid
            }
          />
        ) : (
          <StockAvailabilityScreen
            token={token}
            onSessionInvalid={
              onSessionInvalid
            }
          />
        )}
      </View>
    </View>
  )
}
