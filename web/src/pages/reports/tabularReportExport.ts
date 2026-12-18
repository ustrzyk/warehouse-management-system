// Ogólny eksport zestawień: prawdziwy XLSX, CSV oraz wydruk/PDF.
// Bez zależności npm i bez interpretowania tekstu z bazy jako formuł Excela.

export type ReportCell = string | number | null

// Komplet danych jednego zestawienia, wspólny dla XLSX, CSV i wydruku.
export type TabularReport = {
  title: string
  filenamePrefix: string
  generatedAt: string
  subtitle: string[]
  columns: string[]
  rows: ReportCell[][]
}

// Escapuję tekst do XML/HTML i wycinam znaki sterujące, których XML 1.0 nie przyjmuje.
function xmlEscape(text: string): string {
  return text
    // eslint-disable-next-line no-control-regex -- Znaki niepoprawne w XML 1.0.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function safeText(value: ReportCell): string {
  return value == null ? '' : String(value)
}

// Zamieniam indeks kolumny (od zera) na literę jak w Excelu: A, B, ..., Z, AA, AB...
function columnName(index: number): string {
  let value = index + 1
  let result = ''
  while (value > 0) {
    value -= 1
    result = String.fromCharCode(65 + (value % 26)) + result
    value = Math.floor(value / 26)
  }
  return result
}

// Liczby zapisuję jako wartości, a tekst jako inlineStr, żeby Excel niczego nie przeliczał.
function cellXml(col: number, row: number, value: ReportCell, style = 0): string {
  const ref = `${columnName(col)}${row}`
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Eksport zawiera nieprawidłową liczbę.')
    }
    return `<c r="${ref}" s="2"><v>${value}</v></c>`
  }
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xmlEscape(safeText(value))}</t></is></c>`
}

// Składam jeden wiersz arkusza; nagłówek dostaje styl z pogrubieniem i tłem.
function rowXml(index: number, cells: ReportCell[], header = false): string {
  return `<row r="${index}">${cells.map((value, i) =>
    cellXml(i, index, value, header ? 1 : 0),
  ).join('')}</row>`
}

// Buduję arkusz: metadane na górze, pod nimi zamrożony nagłówek z autofiltrem i dane.
function sheetXml(report: TabularReport): string {
  const meta = [report.title, `Wygenerowano: ${report.generatedAt}`,
    ...report.subtitle, `Liczba pozycji: ${report.rows.length}`]
  // Zostawiam jeden pusty wiersz między metadanymi a nagłówkiem tabeli.
  const headerRow = meta.length + 2
  const lines = meta.map((text, i) => rowXml(i + 1, [text]))
  lines.push(rowXml(headerRow, report.columns, true))
  report.rows.forEach((row, i) => {
    lines.push(rowXml(headerRow + i + 1, row))
  })
  const last = headerRow + report.rows.length
  const lastCol = columnName(report.columns.length - 1)
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<dimension ref="A1:${lastCol}${last}"/>` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="16"/>` +
    `<cols><col min="1" max="${report.columns.length}" width="23" customWidth="1"/></cols>` +
    `<sheetData>${lines.join('')}</sheetData>` +
    `<autoFilter ref="A${headerRow}:${lastCol}${Math.max(headerRow, last)}"/>` +
    `<pageMargins left="0.3" right="0.3" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>` +
    `</worksheet>`
}

// Minimalne style: 0 – zwykły tekst, 1 – nagłówek (biały na niebieskim), 2 – liczba.
function stylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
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
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
}

// Liczę CRC32 wymagane w nagłówkach ZIP-a; wersja bitowa, bez tablicy.
function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff
  for (const byte of bytes) {
    value ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0)
    }
  }
  return (value ^ 0xffffffff) >>> 0
}

// Sklejam kilka tablic bajtów w jedną.
function concatBytes(parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, item) => sum + item.byteLength, 0))
  let offset = 0
  for (const part of parts) {
    result.set(part, offset)
    offset += part.byteLength
  }
  return result
}

// Zapisuję liczby w little-endian, tak jak wymaga format ZIP.
function put16(view: DataView, index: number, value: number): void {
  view.setUint16(index, value, true)
}

function put32(view: DataView, index: number, value: number): void {
  view.setUint32(index, value, true)
}

// Pakuję pliki do ZIP-a bez kompresji (stored) – XLSX to zwykły ZIP z plikami XML.
function zipStored(files: Record<string, string>): Uint8Array {
  const encoder = new TextEncoder()
  const local: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const [filename, source] of Object.entries(files)) {
    const name = encoder.encode(filename)
    const body = encoder.encode(source)
    const checksum = crc32(body)
    // Nagłówek lokalny: nazwy w UTF-8 (0x0800), stała data 1980-01-01, bez kompresji.
    const localHead = new Uint8Array(30)
    const l = new DataView(localHead.buffer)
    put32(l, 0, 0x04034b50)
    put16(l, 4, 20)
    put16(l, 6, 0x0800)
    put16(l, 8, 0)
    put16(l, 10, 0)
    put16(l, 12, 0x0021)
    put32(l, 14, checksum)
    put32(l, 18, body.byteLength)
    put32(l, 22, body.byteLength)
    put16(l, 26, name.byteLength)
    put16(l, 28, 0)
    local.push(localHead, name, body)

    // Wpis katalogu centralnego wskazuje offset nagłówka lokalnego tego pliku.
    const centralHead = new Uint8Array(46)
    const c = new DataView(centralHead.buffer)
    put32(c, 0, 0x02014b50)
    put16(c, 4, 20)
    put16(c, 6, 20)
    put16(c, 8, 0x0800)
    put16(c, 10, 0)
    put16(c, 12, 0)
    put16(c, 14, 0x0021)
    put32(c, 16, checksum)
    put32(c, 20, body.byteLength)
    put32(c, 24, body.byteLength)
    put16(c, 28, name.byteLength)
    put16(c, 30, 0)
    put16(c, 32, 0)
    put16(c, 34, 0)
    put16(c, 36, 0)
    put32(c, 38, 0)
    put32(c, 42, offset)
    central.push(centralHead, name)
    offset += 30 + name.byteLength + body.byteLength
  }
  // Na końcu dokładam katalog centralny i rekord zamykający archiwum.
  const directory = concatBytes(central)
  const ending = new Uint8Array(22)
  const e = new DataView(ending.buffer)
  const count = Object.keys(files).length
  put32(e, 0, 0x06054b50)
  put16(e, 8, count)
  put16(e, 10, count)
  put32(e, 12, directory.byteLength)
  put32(e, 16, offset)
  return concatBytes([...local, directory, ending])
}

// Buduję XLSX ręcznie jako zestaw XML-i w ZIP-ie, bez zewnętrznej biblioteki.
function buildXlsx(report: TabularReport): Uint8Array {
  // Pilnuję, żeby każdy wiersz miał dokładnie tyle komórek, ile jest kolumn.
  if (!report.columns.length || report.rows.some(row => row.length !== report.columns.length)) {
    throw new Error('Kolumny raportu są niespójne.')
  }
  return zipStored({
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
      `<sheets><sheet name="Raport" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`,
    'xl/styles.xml': stylesXml(),
    'xl/worksheets/sheet1.xml': sheetXml(report),
  })
}

// Pobieram plik przez tymczasowy link; URL zwalniam z opóźnieniem, żeby pobieranie ruszyło.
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

// Nazwa pliku to prefiks raportu i data wygenerowania (RRRR-MM-DD).
function filename(report: TabularReport, extension: string): string {
  const date = report.generatedAt.slice(0, 10)
  return `${report.filenamePrefix}_${date}.${extension}`
}

// Eksportuję XLSX; bajty kopiuję do nowej tablicy, żeby Blob dostał czysty ArrayBuffer.
export function downloadTabularXlsx(report: TabularReport): void {
  const bytes = buildXlsx(report)
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  downloadBlob(new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }), filename(report, 'xlsx'))
}

// Escapuję pole CSV. Tekst zaczynający się od =, +, @ lub - poprzedzam apostrofem,
// żeby Excel nie potraktował go jako formuły.
function csvEscape(value: ReportCell): string {
  const source = safeText(value)
  const safe = typeof value !== 'number' && /^[\s]*[=+@\-\t\r]/.test(source)
    ? `'${source}` : source
  return `"${safe.replace(/"/g, '""')}"`
}

// Eksportuję CSV ze średnikiem i BOM-em, żeby Excel poprawnie pokazał polskie znaki.
export function downloadTabularCsv(report: TabularReport): void {
  // Bez linii "sep=;": Excel ignoruje wtedy BOM i psuje polskie znaki.
  const contents = [report.columns.map(csvEscape).join(';'),
    ...report.rows.map(row => row.map(csvEscape).join(';'))]
  downloadBlob(new Blob([`\uFEFF${contents.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8',
  }), filename(report, 'csv'))
}

// Otwieram osobne okno z prostą tabelą HTML i wołam wydruk – stamtąd można też zapisać PDF.
export function printTabularReport(report: TabularReport): void {
  const preview = window.open('', '_blank', 'width=1100,height=740')
  if (!preview) {
    throw new Error('Przeglądarka zablokowała okno wydruku. Zezwól na wyskakujące okna.')
  }
  // Odcinam okno podglądu od strony, z której je otworzyłem.
  preview.opener = null
  // Escapuję każdą komórkę, bo dane z bazy trafiają wprost do HTML-a.
  const rows = report.rows.map(row =>
    `<tr>${row.map(cell => `<td>${xmlEscape(safeText(cell))}</td>`).join('')}</tr>`,
  ).join('')
  // Składam dokument do druku: A4 poziomo, nagłówek tabeli powtarzany na każdej stronie.
  const html = `<!doctype html><html lang="pl"><head><meta charset="utf-8"/>` +
    `<title>${xmlEscape(report.title)}</title>` +
    `<style>@page{size:A4 landscape;margin:12mm}` +
    `body{font-family:Arial,sans-serif;color:#111827;margin:20px;font-size:11px}` +
    `h1{font-size:20px}p{margin:5px 0}` +
    `table{width:100%;border-collapse:collapse;margin-top:18px}` +
    `th,td{border:1px solid #cbd5e1;padding:6px;text-align:left;overflow-wrap:anywhere}` +
    `th{background:#e2e8f0}thead{display:table-header-group}` +
    `tr{break-inside:avoid}@media print{.tip{display:none}}` +
    `</style></head><body>` +
    `<h1>${xmlEscape(report.title)}</h1>` +
    `<p>Wygenerowano: ${xmlEscape(report.generatedAt)}</p>` +
    report.subtitle.map(item => `<p>${xmlEscape(item)}</p>`).join('') +
    `<p>Liczba pozycji: ${report.rows.length}</p>` +
    `<table><thead><tr>${report.columns.map(c => `<th>${xmlEscape(c)}</th>`).join('')}</tr></thead>` +
    `<tbody>${rows}</tbody></table>` +
    `<p class="tip">Aby uzyskać PDF: Drukuj → Zapisz jako PDF.</p>` +
    `</body></html>`
  // Wpisuję HTML do okna i drukuję z opóźnieniem, żeby tabela zdążyła się wyrenderować.
  preview.document.open()
  preview.document.write(html)
  preview.document.close()
  preview.focus()
  preview.setTimeout(() => preview.print(), 250)
}
