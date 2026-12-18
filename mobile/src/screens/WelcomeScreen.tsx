import {
  ScrollView,
  Text,
  View,
} from 'react-native'

import ApiConnectionPanel
  from '../components/ApiConnectionPanel'

import { styles } from '../styles/WelcomeScreen.styles'

// Ekran startowy – diagnostykę połączenia z API pokazuję tylko w trybie deweloperskim.
export default function WelcomeScreen() {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
    >
      <View style={styles.logo}>
        <Text style={styles.logoText}>WMS</Text>
      </View>

      <Text style={styles.title}>
        Warehouse Mobile
      </Text>

      <Text style={styles.subtitle}>
        System zarządzania magazynem
      </Text>

      <View style={styles.card}>
        <View style={styles.statusRow}>
          <View style={styles.statusDot} />

          <Text style={styles.statusText}>
            Aplikacja uruchomiona
          </Text>
        </View>

        <Text style={styles.description}>
          Zintegrowany system zarządzania
          magazynem i procesem kompletacji
          zamówień.
        </Text>

        {__DEV__ && (
          <>
            <View style={styles.divider} />

            <ApiConnectionPanel />
          </>
        )}

        <View style={styles.divider} />

        <Text style={styles.technology}>
          React Native + TypeScript
        </Text>

        <Text style={styles.technology}>
          Expo SDK 58
        </Text>

        <Text style={styles.technology}>
          ASP.NET Core Web API
        </Text>

        <Text style={styles.technology}>
          Microsoft SQL Server
        </Text>
      </View>

      <Text style={styles.version}>
        Warehouse Management System • 0.1.0
      </Text>
    </ScrollView>
  )
}
