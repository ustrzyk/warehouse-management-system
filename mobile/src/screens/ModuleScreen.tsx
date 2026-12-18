import {
  ScrollView,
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

import { styles } from '../styles/ModuleScreen.styles'
import { colors } from '../theme/colors'

type Props = {
  route: WarehouseRoute
}

// Opisy modułów, które wyświetlam na ekranie zastępczym.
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

// Pokazuję kartę modułu, który nie jest jeszcze podłączony do backendu.
export default function ModuleScreen({
  route,
}: Props) {
  // Szukam definicji modułu, żeby wziąć z niej ikonę i kolor.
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
