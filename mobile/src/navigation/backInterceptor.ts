import {
  createContext,
  useContext,
  useEffect,
  useRef,
} from 'react'

// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
export type BackInterceptor = () => void

// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
export type RegisterBackInterceptor = (
  interceptor: BackInterceptor,
) => () => void

// Udostępniam wspólne dane dotyczące systemu magazynowego.
export const BackInterceptorContext =
  createContext<RegisterBackInterceptor | null>(
    null,
  )

// Lets a screen handle the hardware Back button
// (e.g. close a detail view) before the navigator
// returns to the previous route.
export function useBackInterceptor(
  enabled: boolean,
  onBack: BackInterceptor,
) {
  const register = useContext(
    BackInterceptorContext,
  )

  const onBackRef = useRef(onBack)

  // Odświeżam dane po zmianie parametrów widoku.
  useEffect(() => {
    onBackRef.current = onBack
  }, [onBack])

  // Odświeżam dane po zmianie parametrów widoku.
  useEffect(() => {
    if (!enabled || !register) {
      return
    }

    return register(() => {
      onBackRef.current()
    })
  }, [enabled, register])
}
