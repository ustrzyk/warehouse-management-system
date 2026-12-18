import {
  createContext,
  useContext,
  useEffect,
  useRef,
} from 'react'

export type BackInterceptor = () => void

export type RegisterBackInterceptor = (
  interceptor: BackInterceptor,
) => () => void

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

  useEffect(() => {
    onBackRef.current = onBack
  }, [onBack])

  useEffect(() => {
    if (!enabled || !register) {
      return
    }

    return register(() => {
      onBackRef.current()
    })
  }, [enabled, register])
}
