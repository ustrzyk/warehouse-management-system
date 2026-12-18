// Udostępniam wspólne dane dotyczące systemu magazynowego.
export const MAX_MOBILE_QUANTITY =
  999999999.999

// Przetwarzam systemu magazynowego.
export function parseQuantity(
  value: string,
): number | null {
  const normalized =
    value.trim().replace(',', '.')

  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) {
    return null
  }

  const quantity = Number(normalized)

  return isValidQuantity(quantity)
    ? quantity
    : null
}

// Sprawdzam wymagane warunki w procesie systemu magazynowego.
export function isValidQuantity(
  quantity: number,
): boolean {
  if (
    !Number.isFinite(quantity) ||
    quantity < 0.001 ||
    quantity > MAX_MOBILE_QUANTITY
  ) {
    return false
  }

  return Number(quantity.toFixed(3)) === quantity
}

// Sprawdzam poprawność danych w procesie systemu magazynowego.
export function validateQuantity(
  value: string,
): string | null {
  if (parseQuantity(value) === null) {
    return (
      'Wprowadź dodatnią ilość od 0,001 ' +
      'do 999 999 999,999, maksymalnie ' +
      'z trzema miejscami po przecinku.'
    )
  }

  return null
}
