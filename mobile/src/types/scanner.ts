export type ScanSource =
  | 'camera'
  | 'manual'

export type ScanResult = {
  code: string
  format: string
  source: ScanSource
  scannedAtUtc: string
}

export const barcodeFormatNames:
  Record<string, string> = {
  ean13: 'EAN-13',
  ean8: 'EAN-8',
  upc_a: 'UPC-A',
  upc_e: 'UPC-E',
  code128: 'Code 128',
  code39: 'Code 39',
  code93: 'Code 93',
  itf14: 'ITF',
  qr: 'QR',
  datamatrix: 'Data Matrix',
  manual: 'Wprowadzony ręcznie',
}
