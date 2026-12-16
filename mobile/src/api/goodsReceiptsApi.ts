import { apiRequest } from './apiClient'
import { ApiError } from './apiError'
import { getLogisticUnit } from './logisticUnitsApi'
import { validateBarcode } from '../utils/barcodeValidation'
import {
  isValidQuantity,
} from '../utils/quantityValidation'

import type { PagedResult } from '../types/common'

import type {
  GoodsReceipt,
  GoodsReceiptDetails,
  GoodsReceiptItem,
  GoodsReceiptListQuery,
  GoodsReceiptStatus,
  CreateGoodsReceiptRequest,
  AddGoodsReceiptItemRequest,
} from '../types/goodsReceipts'

const statusValues: Record<GoodsReceiptStatus, number> = {
  Draft: 0,
  Received: 1,
}

function isValidId(id: number): boolean {
  return Number.isInteger(id) && id > 0 && id <= 2147483647
}

function receiptPath(id: number): string {
  if (!isValidId(id)) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator przyjęcia.',
    )
  }

  return `/api/goods-receipts/${id}`
}

export async function getGoodsReceipts(
  token: string,
  query: GoodsReceiptListQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<GoodsReceipt>> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20
  const search = query.search?.trim() ?? ''

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100 ||
    search.length > 100
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowe parametry wyszukiwania przyjęć.',
    )
  }

  const parameters = [
    `Page=${page}`,
    `PageSize=${pageSize}`,
  ]

  if (search) {
    parameters.push(`Search=${encodeURIComponent(search)}`)
  }

  if (query.status !== undefined) {
    const status = statusValues[query.status]

    if (!Number.isInteger(status)) {
      throw new ApiError(
        'configuration',
        'Nieprawidłowy status przyjęcia.',
      )
    }

    parameters.push(`Status=${status}`)
  }

  if (query.warehouseId !== undefined) {
    if (!isValidId(query.warehouseId)) {
      throw new ApiError(
        'configuration',
        'Nieprawidłowy identyfikator magazynu.',
      )
    }

    parameters.push(`WarehouseId=${query.warehouseId}`)
  }

  const result = await apiRequest<PagedResult<GoodsReceipt>>(
    `/api/goods-receipts?${parameters.join('&')}`,
    { token, signal },
  )

  if (
    !Array.isArray(result?.items) ||
    !Number.isInteger(result.totalCount) ||
    result.totalCount < 0 ||
    result.page !== page ||
    result.pageSize !== pageSize
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłową listę przyjęć.',
    )
  }

  return result
}

export async function getGoodsReceipt(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<GoodsReceipt> {
  const receipt = await apiRequest<GoodsReceipt>(
    receiptPath(id),
    { token, signal },
  )

  if (receipt?.id !== id) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe dane przyjęcia.',
    )
  }

  return receipt
}

export async function getGoodsReceiptItems(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<GoodsReceiptItem[]> {
  const items = await apiRequest<GoodsReceiptItem[]>(
    `${receiptPath(id)}/items`,
    { token, signal },
  )

  if (
    !Array.isArray(items) ||
    items.some(item =>
      item?.goodsReceiptId !== id ||
      !Number.isFinite(item.quantity),
    )
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe pozycje przyjęcia.',
    )
  }

  return items
}

export async function getGoodsReceiptDetails(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<GoodsReceiptDetails> {
  const [receipt, items] = await Promise.all([
    getGoodsReceipt(token, id, signal),
    getGoodsReceiptItems(token, id, signal),
  ])

  const logisticUnit = receipt.logisticUnitId === null
    ? null
    : await getLogisticUnit(token, receipt.logisticUnitId, signal)

  return { receipt, items, logisticUnit }
}

export async function createGoodsReceipt(
  token: string,
  request: CreateGoodsReceiptRequest,
  signal?: AbortSignal,
): Promise<GoodsReceipt> {
  const number =
    request.number.trim().toUpperCase()

  const supplierName =
    request.supplierName?.trim() || null

  if (number.length > 50 || validateBarcode(number) !== null) {
    throw new ApiError(
      'configuration',
      'Numer dokumentu musi zawierać od 1 do 50 znaków.',
    )
  }

  if (!isValidId(request.warehouseId)) {
    throw new ApiError(
      'configuration',
      'Wybierz prawidłowy magazyn.',
    )
  }

  if (
    supplierName !== null &&
    supplierName.length > 150
  ) {
    throw new ApiError(
      'configuration',
      'Nazwa dostawcy może mieć maksymalnie 150 znaków.',
    )
  }

  const receipt = await apiRequest<GoodsReceipt>(
    '/api/goods-receipts',
    {
      method: 'POST',
      token,
      signal,
      body: {
        number,
        warehouseId: request.warehouseId,
        supplierName,
      },
    },
  )

  if (
    !receipt ||
    !isValidId(receipt.id) ||
    receipt.number !== number ||
    receipt.warehouseId !== request.warehouseId ||
    receipt.status !== 'Draft'
  ) {
    throw new ApiError(
      'invalid-response',
      'Nie udało się potwierdzić utworzenia dokumentu.',
    )
  }

  return receipt
}

export async function addGoodsReceiptItem(
  token: string,
  receiptId: number,
  request: AddGoodsReceiptItemRequest,
  signal?: AbortSignal,
): Promise<GoodsReceiptItem> {
  const path = receiptPath(receiptId)

  if (!isValidId(request.productId)) {
    throw new ApiError(
      'configuration',
      'Wybierz prawidłowy produkt.',
    )
  }

  if (
    request.productBatchId !== null &&
    !isValidId(request.productBatchId)
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator partii.',
    )
  }

  if (!isValidQuantity(request.quantity)) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowa ilość produktu.',
    )
  }

  const item = await apiRequest<GoodsReceiptItem>(
    `${path}/items`,
    {
      method: 'POST',
      token,
      signal,
      body: {
        productId: request.productId,
        productBatchId: request.productBatchId,
        quantity: request.quantity,
      },
    },
  )

  if (
    !item ||
    !isValidId(item.id) ||
    item.goodsReceiptId !== receiptId ||
    item.productId !== request.productId ||
    item.productBatchId !== request.productBatchId ||
    item.quantity !== request.quantity
  ) {
    throw new ApiError(
      'invalid-response',
      'Nie udało się potwierdzić zapisania pozycji.',
    )
  }

  return item
}

export async function confirmGoodsReceipt(
  token: string,
  receiptId: number,
  signal?: AbortSignal,
): Promise<GoodsReceipt> {
  const path = receiptPath(receiptId)

  const receipt = await apiRequest<GoodsReceipt>(
    `${path}/confirm`,
    {
      method: 'POST',
      token,
      signal,
    },
  )

  if (
    !receipt ||
    receipt.id !== receiptId ||
    receipt.status !== 'Received' ||
    receipt.logisticUnitId === null ||
    !isValidId(receipt.logisticUnitId) ||
    typeof receipt.receivedAtUtc !== 'string' ||
    !Number.isFinite(
      Date.parse(receipt.receivedAtUtc),
    )
  ) {
    throw new ApiError(
      'invalid-response',
      'Nie udało się potwierdzić wyniku przyjęcia.',
    )
  }

  return receipt
}
