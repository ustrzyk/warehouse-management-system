import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import {
  routeTitles,
  warehouseModules,
} from '../navigation/routes'

import type {
  WarehouseRoute,
} from '../navigation/routes'

import { colors } from '../theme/colors'

type Props = {
  route: WarehouseRoute
}

const moduleDescriptions:
  Partial<Record<WarehouseRoute, string>> = {
  scanner:
    'Skanowanie kodów kreskowych produktów, ' +
    'palet oraz lokalizacji magazynowych.',

  receipts:
    'Podgląd przyjęć i rejestrowanie ' +
    'przyjmowanego towaru.',

  putaway:
    'Odkładanie palet do wybranych ' +
    'lokalizacji magazynowych.',

  movements:
    'Przemieszczanie palet pomiędzy ' +
    'lokalizacjami magazynowymi.',

  picking:
    'Realizacja zleceń kompletacji ' +
    'oraz potwierdzanie pobrania produktów.',

  'logistic-units':
    'Wyszukiwanie palet, podgląd zawartości ' +
    'oraz lokalizacji.',

  products:
    'Wyszukiwanie produktów i podgląd ' +
    'ich danych magazynowych.',

  stock:
    'Sprawdzanie fizycznego, zarezerwowanego ' +
    'oraz dostępnego stanu magazynowego.',
}

export default function ModuleScreen({
  route,
}: Props) {
  const module = warehouseModules.find(
    item => item.route === route,
  )

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
    >
      <View style={styles.card}>
        <View
          style={[
            styles.iconContainer,
            {
              backgroundColor:
                module?.color ?? colors.primary,
            },
          ]}
        >
          <Text style={styles.icon}>
            {module?.icon ?? '▦'}
          </Text>
        </View>

        <Text style={styles.title}>
          {routeTitles[route]}
        </Text>

        <Text style={styles.description}>
          {moduleDescriptions[route]}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.status}>
          Moduł w przygotowaniu
        </Text>

        <Text style={styles.info}>
          Funkcjonalność zostanie połączona
          z backendem w kolejnym etapie
          rozwoju aplikacji.
        </Text>
      </View>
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
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  card: {
    width: '100%',
    maxWidth: 480,
    padding: 24,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },

  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  icon: {
    fontSize: 32,
    color: colors.white,
    fontWeight: '700',
  },

  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 12,
  },

  description: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.textSecondary,
    textAlign: 'center',
  },

  divider: {
    width: '100%',
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 24,
  },

  status: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.warning,
    marginBottom: 10,
  },

  info: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.textSecondary,
  },
})
