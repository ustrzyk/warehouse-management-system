import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import ApiConnectionPanel
  from '../components/ApiConnectionPanel'

import { colors } from '../theme/colors'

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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 64,
  },

  logo: {
    width: 96,
    height: 96,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },

  logoText: {
    color: colors.white,
    fontSize: 26,
    fontWeight: '800',
  },

  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },

  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 28,
  },

  card: {
    width: '100%',
    maxWidth: 420,
    padding: 24,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
  },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },

  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.success,
    marginRight: 10,
  },

  statusText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.success,
  },

  description: {
    fontSize: 15,
    color: colors.textSecondary,
    lineHeight: 23,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 20,
  },

  technology: {
    fontSize: 14,
    color: colors.textSecondary,
    marginVertical: 4,
  },

  version: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 30,
    textAlign: 'center',
  },
})
