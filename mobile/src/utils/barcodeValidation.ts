export const MAX_BARCODE_LENGTH = 256

export function normalizeBarcode(
  value: string,
): string {
  return value.trim()
}

export function validateBarcode(
  value: string,
): string | null {
  const code = normalizeBarcode(value)

  if (!code) {
    return 'Wprowadź lub zeskanuj kod.'
  }

  if (code.length > MAX_BARCODE_LENGTH) {
    return 'Kod jest zbyt długi.'
  }

  for (const character of code) {
    const charCode = character.charCodeAt(0)

    if (charCode < 32 || charCode === 127) {
      return 'Kod zawiera niedozwolone znaki.'
    }
  }

  return null
}
