// Raport dostępności magazynowej: eksport XLSX, CSV oraz wydruk / Zapisz jako PDF.
// Bez nowych zależności npm. XLSX to standardowy pakiet Open XML (ZIP, bez kompresji).

// Jeden wiersz dostępności: stan fizyczny, zapotrzebowanie i wolny zapas produktu.
export type AvailabilityRow = {
  warehouseId: number
  warehouseCode: string
  productId: number
  productCode: string
  productName: string
  unitSymbol: string
  physicalQuantity: number
  outstandingQuantity: number
  freeQuantity: number
}

// Kontekst raportu, który wypisuję w nagłówku każdego eksportu.
export type ReportInfo = {
  generatedAt: string
  warehouseLabel: string
  search: string
}

// Kolejność nagłówków musi się zgadzać z kolumnami w XLSX, CSV i wydruku.
const headings = [
  'Magazyn', 'Kod produktu', 'Nazwa produktu', 'J.m.',
  'Stan fizyczny', 'Zapotrzebowanie', 'Wolny zapas',
] as const

// Formatuję ilość po polsku, maksymalnie z trzema miejscami po przecinku.
export function formatReportQuantity(value: number): string {
  return value.toLocaleString('pl-PL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  })
}

// Escapuję tekst do XML/HTML i usuwam znaki sterujące.
function xmlEscape(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex -- Usuwanie znakow niedozwolonych w XML 1.0.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// Przed eksportem sprawdzam, czy żadna ilość nie jest NaN ani Infinity.
function checkNumbers(rows: AvailabilityRow[]): void {
  for (const row of rows) {
    for (const value of [
      row.physicalQuantity,
      row.outstandingQuantity,
      row.freeQuantity,
    ]) {
      if (!Number.isFinite(value)) {
        throw new Error('Dane raportu zawierają nieprawidłową ilość.')
      }
    }
  }
}

// ---------------------------------------------------------------------------
// XLSX: ISO/IEC 29500, minimalny poprawny dokument OOXML.
// Komórki tekstowe zapisujemy jako inlineStr (nie jako formuły).
// Komórki ilościowe są liczbami, co umożliwia obliczenia w Excelu.
// ---------------------------------------------------------------------------

// Zamieniam indeks kolumny na literę Excela (0 → A, 26 → AA).
function columnName(index: number): string {
  let result = ''
  let number = index + 1
  while (number > 0) {
    number -= 1
    result = String.fromCharCode(65 + (number % 26)) + result
    number = Math.floor(number / 26)
  }
  return result
}

// Komórka tekstowa jako inlineStr – tekst z bazy nigdy nie stanie się formułą.
function textCell(column: number, row: number, value: string, style = 0): string {
  const reference = `${columnName(column)}${row}`
  return `<c r="${reference}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`
}

// Komórka liczbowa ze stylem 2, czyli formatem #,##0.000.
function numberCell(column: number, row: number, value: number): string {
  const reference = `${columnName(column)}${row}`
  return `<c r="${reference}" s="2"><v>${value}</v></c>`
}

// Buduję arkusz: opis raportu w wierszach 1–5, nagłówki kolumn w 7, dane od wiersza 8.
function spreadsheetXml(rows: AvailabilityRow[], info: ReportInfo): string {
  const line = (number: number, cells: string[]): string =>
    `<row r="${number}">${cells.join('')}</row>`

  const lines: string[] = [
    line(1, [textCell(0, 1, 'Raport dostępności magazynowej', 1)]),
    line(2, [textCell(0, 2, `Wygenerowano: ${info.generatedAt}`)]),
    line(3, [textCell(0, 3, `Magazyn: ${info.warehouseLabel}`)]),
    line(4, [textCell(0, 4, `Wyszukiwanie: ${info.search || 'brak'}`)]),
    line(5, [textCell(0, 5, `Liczba pozycji: ${rows.length}`)]),
    line(7, headings.map((heading, i) => textCell(i, 7, heading, 1))),
  ]

  for (let i = 0; i < rows.length; i += 1) {
    const item = rows[i]
    const r = i + 8
    lines.push(line(r, [
      textCell(0, r, item.warehouseCode),
      textCell(1, r, item.productCode),
      textCell(2, r, item.productName),
      textCell(3, r, item.unitSymbol),
      numberCell(4, r, item.physicalQuantity),
      numberCell(5, r, item.outstandingQuantity),
      numberCell(6, r, item.freeQuantity),
    ]))
  }

  // Przy pustym raporcie zakres i tak kończy się na wierszu nagłówków.
  const lastRow = Math.max(7, rows.length + 7)

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<dimension ref="A1:G${lastRow}"/>` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="7" topLeftCell="A8" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="16"/>` +
    `<cols>` +
    `<col min="1" max="1" width="17" customWidth="1"/>` +
    `<col min="2" max="2" width="21" customWidth="1"/>` +
    `<col min="3" max="3" width="43" customWidth="1"/>` +
    `<col min="4" max="4" width="11" customWidth="1"/>` +
    `<col min="5" max="7" width="21" customWidth="1"/>` +
    `</cols>` +
    `<sheetData>${lines.join('')}</sheetData>` +
    `<autoFilter ref="A7:G${lastRow}"/>` +
    `<pageMargins left="0.3" right="0.3" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>` +
    `</worksheet>`
}

// Style: 0 – tekst, 1 – nagłówek (biały na niebieskim), 2 – liczba z trzema miejscami.
function stylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.000"/></numFmts>` +
    `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font></fonts>` +
    `<fills count="3"><fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF1D4ED8"/><bgColor indexed="64"/></patternFill></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="3">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
}

// CRC-32 IEEE potrzebny do nagłówków ZIP.
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

// Sklejam fragmenty ZIP-a w jedną tablicę bajtów.
function concatBytes(parts: Uint8Array[]): Uint8Array {
  const size = parts.reduce((sum, item) => sum + item.byteLength, 0)
  const output = new Uint8Array(size)
  let offset = 0
  for (const part of parts) {
    output.set(part, offset)
    offset += part.byteLength
  }
  return output
}

// Zapisuję liczby w little-endian, jak wymaga format ZIP.
function write16(view: DataView, offset: number, number: number): void {
  view.setUint16(offset, number, true)
}

function write32(view: DataView, offset: number, number: number): void {
  view.setUint32(offset, number, true)
}

// Pakuję pliki do ZIP-a metodą stored, czyli bez kompresji.
function zipStored(files: Record<string, string>): Uint8Array {
  const encoder = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const [filename, body] of Object.entries(files)) {
    const name = encoder.encode(filename)
    const content = encoder.encode(body)
    const checksum = crc32(content)
    // Najpierw nagłówek lokalny, a zaraz za nim nazwa i treść pliku.
    const localHeader = new Uint8Array(30)
    const lv = new DataView(localHeader.buffer)
    write32(lv, 0, 0x04034b50)
    write16(lv, 4, 20)
    write16(lv, 6, 0x0800) // UTF-8
    write16(lv, 8, 0) // stored: bez kompresji
    write16(lv, 10, 0)
    write16(lv, 12, 0x0021) // data ZIP: 1980-01-01
    write32(lv, 14, checksum)
    write32(lv, 18, content.byteLength)
    write32(lv, 22, content.byteLength)
    write16(lv, 26, name.byteLength)
    write16(lv, 28, 0)
    localParts.push(localHeader, name, content)

    // Potem wpis katalogu centralnego z offsetem nagłówka lokalnego.
    const centralHeader = new Uint8Array(46)
    const cv = new DataView(centralHeader.buffer)
    write32(cv, 0, 0x02014b50)
    write16(cv, 4, 20)
    write16(cv, 6, 20)
    write16(cv, 8, 0x0800)
    write16(cv, 10, 0)
    write16(cv, 12, 0)
    write16(cv, 14, 0x0021)
    write32(cv, 16, checksum)
    write32(cv, 20, content.byteLength)
    write32(cv, 24, content.byteLength)
    write16(cv, 28, name.byteLength)
    write16(cv, 30, 0)
    write16(cv, 32, 0)
    write16(cv, 34, 0)
    write16(cv, 36, 0)
    write32(cv, 38, 0)
    write32(cv, 42, offset)
    centralParts.push(centralHeader, name)
    offset += 30 + name.byteLength + content.byteLength
  }

  // Zamykam archiwum katalogiem centralnym i rekordem końcowym.
  const central = concatBytes(centralParts)
  const end = new Uint8Array(22)
  const view = new DataView(end.buffer)
  const count = Object.keys(files).length
  write32(view, 0, 0x06054b50)
  write16(view, 4, 0)
  write16(view, 6, 0)
  write16(view, 8, count)
  write16(view, 10, count)
  write32(view, 12, central.byteLength)
  write32(view, 16, offset)
  write16(view, 20, 0)
  return concatBytes([...localParts, central, end])
}

// Składam minimalny pakiet XLSX: typy, relacje, skoroszyt, style i jeden arkusz.
export function buildStockXlsxBytes(rows: AvailabilityRow[], info: ReportInfo): Uint8Array {
  checkNumbers(rows)
  const files: Record<string, string> = {
    '[Content_Types].xml':
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `</Types>`,
    '_rels/.rels':
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`,
    'xl/workbook.xml':
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
      `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets><sheet name="Dostępność" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`,
    'xl/styles.xml': stylesXml(),
    'xl/worksheets/sheet1.xml': spreadsheetXml(rows, info),
  }
  return zipStored(files)
}

// Pobieram plik przez tymczasowy link i po chwili zwalniam URL.
function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}

// Do nazwy pliku biorę datę raportu; gdy nie da się jej odczytać, wstawiam "raport".
function fileSuffix(info: ReportInfo): string {
  const normalizedDate = new Date(info.generatedAt)
  return Number.isNaN(normalizedDate.getTime())
    ? 'raport'
    : normalizedDate.toISOString().slice(0, 10)
}

// Eksportuję XLSX; kopia bajtów daje Blobowi czysty ArrayBuffer.
export function downloadStockXlsx(rows: AvailabilityRow[], info: ReportInfo): void {
  const bytes = buildStockXlsxBytes(rows, info)
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  downloadBlob(
    new Blob([copy], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `raport_dostepnosci_${fileSuffix(info)}.xlsx`,
  )
}

// Escapuję pole CSV: podwajam cudzysłowy i całość biorę w cudzysłów.
function csvEscape(value: string): string {
  // Neutralizujemy CSV formula injection dla tekstów z katalogu.
  const safe = /^[\s]*[=+@\-\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

// W CSV daję przecinek dziesiętny, żeby polski Excel odczytał liczby.
function csvNumber(value: number): string {
  return String(value).replace('.', ',')
}

// Eksportuję CSV ze średnikiem jako separatorem i BOM-em dla polskich znaków.
export function downloadStockCsv(rows: AvailabilityRow[], info: ReportInfo): void {
  checkNumbers(rows)
  // Bez linii "sep=;": Excel ignoruje wtedy BOM i psuje polskie znaki.
  const lines = [
    headings.map(csvEscape).join(';'),
    ...rows.map(item => [
      csvEscape(item.warehouseCode),
      csvEscape(item.productCode),
      csvEscape(item.productName),
      csvEscape(item.unitSymbol),
      csvNumber(item.physicalQuantity),
      csvNumber(item.outstandingQuantity),
      csvNumber(item.freeQuantity),
    ].join(';')),
  ]
  downloadBlob(
    new Blob([`\uFEFF${lines.join('\r\n')}`], {
      type: 'text/csv;charset=utf-8',
    }),
    `raport_dostepnosci_${fileSuffix(info)}.csv`,
  )
}

// Otwieram okno podglądu z tabelą i od razu wołam wydruk (stąd też Zapisz jako PDF).
export function printStockReport(rows: AvailabilityRow[], info: ReportInfo): void {
  checkNumbers(rows)
  // Wywołanie bezpośrednio z click; przeglądarka może zablokować popup.
  const preview = window.open('', '_blank', 'width=1100,height=740')
  if (!preview) {
    throw new Error('Przeglądarka zablokowała okno wydruku. Zezwól na wyskakujące okna dla tej strony.')
  }
  // Odcinam podgląd od okna aplikacji.
  preview.opener = null

  // Buduję wiersze tabeli z ilościami sformatowanymi tak jak na ekranie.
  const body = rows.map(item => `<tr>${[
    item.warehouseCode,
    item.productCode,
    item.productName,
    item.unitSymbol,
    formatReportQuantity(item.physicalQuantity),
    formatReportQuantity(item.outstandingQuantity),
    formatReportQuantity(item.freeQuantity),
  ].map(text => `<td>${xmlEscape(text)}</td>`).join('')}</tr>`).join('')

  // Składam stronę do druku: A4 poziomo, ilości wyrównane do prawej.
  const html = `<!doctype html><html lang="pl"><head><meta charset="utf-8"/>` +
    `<title>Raport dostępności magazynowej</title>` +
    `<style>` +
    `@page{size:A4 landscape;margin:12mm}` +
    `body{font-family:Arial,sans-serif;color:#111827;margin:20px;font-size:11px}` +
    `h1{font-size:20px;margin:0 0 12px}p{margin:4px 0}` +
    `table{width:100%;border-collapse:collapse;margin-top:18px}` +
    `th,td{border:1px solid #cbd5e1;padding:6px;text-align:left;overflow-wrap:anywhere}` +
    `th{background:#e2e8f0}thead{display:table-header-group}` +
    `tr{break-inside:avoid}td:nth-child(n+5){text-align:right;font-variant-numeric:tabular-nums}` +
    `.actions{margin-top:15px}@media print{.actions{display:none}}` +
    `</style></head><body>` +
    `<h1>Raport dostępności magazynowej</h1>` +
    `<p>Wygenerowano: ${xmlEscape(info.generatedAt)}</p>` +
    `<p>Magazyn: ${xmlEscape(info.warehouseLabel)}</p>` +
    `<p>Wyszukiwanie: ${xmlEscape(info.search || 'brak')}</p>` +
    `<p>Liczba pozycji: ${rows.length}</p>` +
    `<table><thead><tr>${headings.map(item => `<th>${xmlEscape(item)}</th>`).join('')}</tr></thead>` +
    `<tbody>${body}</tbody></table>` +
    `<p class="actions">Aby uzyskać PDF, wybierz Drukuj → Zapisz jako PDF.</p>` +
    `</body></html>`

  // Wpisuję gotowy HTML do okna podglądu.
  preview.document.open()
  preview.document.write(html)
  preview.document.close()
  preview.focus()
  // Użytkownik może też wywołać Ctrl+P w otwartym oknie podglądu.
  preview.setTimeout(() => preview.print(), 250)
}
