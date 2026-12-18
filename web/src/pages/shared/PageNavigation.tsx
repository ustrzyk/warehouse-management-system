type Props = {
  page: number
  pages: number
  onPage: (page: number) => void
}

// Pokazuję przyciski poprzedniej i następnej strony; przy jednej stronie nic nie renderuję.
export default function PageNavigation({ page, pages, onPage }: Props) {
  if (pages <= 1) return null
  return (
    <div className="pagination">
      <span>Strona {page} z {pages}</span>
      <div className="pagination-actions">
        <button type="button" className="button-secondary"
          disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Poprzednia
        </button>
        <button type="button" className="button-secondary"
          disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Następna
        </button>
      </div>
    </div>
  )
}
