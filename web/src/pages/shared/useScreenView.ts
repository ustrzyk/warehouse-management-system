import { useSearchParams } from 'react-router'

export function useScreenView(defaultView = 'data') {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') || defaultView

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
