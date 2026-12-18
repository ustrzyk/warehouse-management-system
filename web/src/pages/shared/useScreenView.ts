import { useSearchParams } from 'react-router'

// Trzymam aktywną zakładkę w parametrze ?view, żeby przetrwała odświeżenie strony.
export function useScreenView(defaultView = 'data') {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') || defaultView

  // Dla widoku domyślnego usuwam parametr, żeby adres był krótszy.
  function setView(next: string) {
    setParams(current => {
      const updated = new URLSearchParams(current)
      if (next === defaultView) updated.delete('view')
      else updated.set('view', next)
      return updated
    })
  }

  return [view, setView] as const
}
