export function orderStatus(status: string): string {
  switch (status) {
    case 'Draft': return 'Szkic'
    case 'Released': return 'Do kompletacji'
    case 'Completed': return 'Skompletowane'
    case 'Shipped': return 'Wysłane'
    default: return status
  }
}
