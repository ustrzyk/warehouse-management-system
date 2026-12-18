// Udostępniam wspólne dane dotyczące skanowania kodów.
export const MAX_BARCODE_LENGTH = 100

// Przetwarzam kod kreskowy.
export function normalizeBarcode(
  value: string,
): string {
  return value.trim()
}

// An EAN-13 starting with 0 is the same label as a
// 12-digit UPC-A; camera scanners may report either form.
export function isSameEan(
  ean: string | null | undefined,
  code: string,
): boolean {
  if (!ean) {
    return false
  }

  if (ean === code) {
    return true
  }

  if (ean.length === 13 && code.length === 12) {
    return ean === `0${code}`
  }

  if (ean.length === 12 && code.length === 13) {
    return code === `0${ean}`
  }

  return false
}

// Sprawdzam poprawność danych dla: kod kreskowy.
export function validateBarcode(
  value: string,
): string | null {
  const code = normalizeBarcode(value)

  if (!code) {
    return 'Wprowadź lub zeskanuj kod.'
  }

  if (code.length > MAX_BARCODE_LENGTH) {
    return (
      'Kod może mieć maksymalnie ' +
      `${MAX_BARCODE_LENGTH} znaków.`
    )
  }

  for (const character of code) {
    const charCode = character.charCodeAt(0)

    if (charCode < 32 || charCode === 127) {
      return 'Kod zawiera niedozwolone znaki.'
    }
  }

  return null
}
