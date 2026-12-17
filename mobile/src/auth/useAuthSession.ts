import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import { AppState } from 'react-native'

import { getCurrentUser } from '../api/authApi'
import { ApiError } from '../api/apiError'

import {
  isSessionExpired,
  readSession,
  removeSession,
  saveSession,
} from './sessionStorage'

import type { AuthSession } from '../types/auth'

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | {
      status: 'signed-in'
      session: AuthSession
    }
  | {
      status: 'error'
      message: string
      action: 'restore' | 'logout'
    }

export type SessionVerificationState =
  | { status: 'idle' }
  | { status: 'checking' }
  | {
      status: 'error'
      message: string
    }

export function useAuthSession() {
  const [state, setState] = useState<AuthState>({
    status: 'loading',
  })

  const [verification, setVerification] =
    useState<SessionVerificationState>({
      status: 'idle',
    })

  const operationRef = useRef(0)

  const controllerRef =
    useRef<AbortController | null>(null)

  const verificationRef =
    useRef<AbortController | null>(null)

  const storageQueueRef =
    useRef<Promise<void>>(Promise.resolve())

  const withStorage = useCallback(
    <T,>(operation: () => Promise<T>): Promise<T> => {
      const result =
        storageQueueRef.current.then(operation)

      storageQueueRef.current = result.then(
        () => undefined,
        () => undefined,
      )

      return result
    },
    [],
  )

  const beginOperation = useCallback(() => {
    controllerRef.current?.abort()
    verificationRef.current?.abort()
    verificationRef.current = null

    const controller = new AbortController()

    controllerRef.current = controller

    const id = ++operationRef.current

    setVerification({ status: 'idle' })

    return { id, controller }
  }, [])

  const isCurrent = useCallback(
    (id: number) => operationRef.current === id,
    [],
  )

  const signOut = useCallback(async () => {
    const { id } = beginOperation()

    setState({ status: 'loading' })

    try {
      await withStorage(removeSession)

      if (isCurrent(id)) {
        setState({ status: 'signed-out' })
      }
    } catch {
      if (isCurrent(id)) {
        setState({
          status: 'error',
          message:
            'Nie udało się usunąć zapisanej sesji. ' +
            'Ponów wylogowanie.',
          action: 'logout',
        })
      }
    }
  }, [beginOperation, isCurrent, withStorage])

  const restoreSession = useCallback(async () => {
    const { id, controller } = beginOperation()

    setState({ status: 'loading' })

    try {
      const stored = await withStorage(readSession)

      if (!isCurrent(id)) {
        return
      }

      if (!stored) {
        setState({ status: 'signed-out' })
        return
      }

      const user = await getCurrentUser(
        stored.accessToken,
        controller.signal,
      )

      if (!isCurrent(id)) {
        return
      }

      if (isSessionExpired(stored.expiresAtUtc)) {
        await signOut()
        return
      }

      setState({
        status: 'signed-in',
        session: {
          accessToken: stored.accessToken,
          expiresAtUtc: stored.expiresAtUtc,
          user,
        },
      })
    } catch (error) {
      if (!isCurrent(id)) {
        return
      }

      if (
        error instanceof ApiError &&
        (
          error.status === 401 ||
          error.status === 403
        )
      ) {
        await signOut()
        return
      }

      setState({
        status: 'error',
        message:
          'Nie udało się zweryfikować sesji. ' +
          'Sprawdź połączenie z serwerem i spróbuj ponownie.',
        action: 'restore',
      })
    }
  }, [
    beginOperation,
    isCurrent,
    signOut,
    withStorage,
  ])

  const signIn = useCallback(
    async (session: AuthSession): Promise<void> => {
      const { id } = beginOperation()

      try {
        await withStorage(() => saveSession(session))
      } catch {
        throw new Error(
          'Nie udało się bezpiecznie zapisać sesji.',
        )
      }

      if (!isCurrent(id)) {
        return
      }

      if (isSessionExpired(session.expiresAtUtc)) {
        await signOut()
        return
      }

      setState({
        status: 'signed-in',
        session,
      })
    },
    [
      beginOperation,
      isCurrent,
      signOut,
      withStorage,
    ],
  )

  const verifySession = useCallback(
    async (session: AuthSession): Promise<void> => {
      if (verificationRef.current) {
        return
      }

      if (isSessionExpired(session.expiresAtUtc)) {
        await signOut()
        return
      }

      const controller = new AbortController()
      verificationRef.current = controller

      const operationId = operationRef.current

      function canApplyResult() {
        return (
          !controller.signal.aborted &&
          isCurrent(operationId) &&
          verificationRef.current === controller
        )
      }

      setVerification({ status: 'checking' })

      try {
        const user = await getCurrentUser(
          session.accessToken,
          controller.signal,
        )

        if (!canApplyResult()) {
          return
        }

        if (
          user.id !== session.user.id ||
          isSessionExpired(session.expiresAtUtc)
        ) {
          await signOut()
          return
        }

        setState(previous => {
          if (
            previous.status !== 'signed-in' ||
            previous.session.accessToken !==
              session.accessToken
          ) {
            return previous
          }

          return {
            status: 'signed-in',
            session: {
              ...previous.session,
              user,
            },
          }
        })

        setVerification({ status: 'idle' })
      } catch (error) {
        if (!canApplyResult()) {
          return
        }

        if (
          error instanceof ApiError &&
          (
            error.status === 401 ||
            error.status === 403
          )
        ) {
          await signOut()
          return
        }

        setVerification({
          status: 'error',
          message:
            'Nie udało się potwierdzić ważności sesji. ' +
            'Sprawdź połączenie z serwerem. ' +
            'Rozpoczęta operacja została zachowana.',
        })
      } finally {
        if (verificationRef.current === controller) {
          verificationRef.current = null
        }
      }
    },
    [isCurrent, signOut],
  )

  useEffect(() => {
    void restoreSession()

    return () => {
      operationRef.current += 1
      controllerRef.current?.abort()
      verificationRef.current?.abort()
      verificationRef.current = null
    }
  }, [restoreSession])

  const session =
    state.status === 'signed-in'
      ? state.session
      : null

  useEffect(() => {
    if (!session) {
      return
    }

    let timer: ReturnType<typeof setTimeout>

    function checkExpiration() {
      clearTimeout(timer)

      const remaining =
        Date.parse(session!.expiresAtUtc) -
        Date.now()

      if (
        !Number.isFinite(remaining) ||
        remaining <= 0
      ) {
        void signOut()
        return
      }

      timer = setTimeout(
        checkExpiration,
        Math.min(remaining, 2_147_483_647),
      )
    }

    checkExpiration()

    return () => {
      clearTimeout(timer)
    }
  }, [session, signOut])

  useEffect(() => {
    if (!session) {
      return
    }

    const subscription = AppState.addEventListener(
      'change',
      nextState => {
        if (nextState === 'active') {
          void verifySession(session)
        }
      },
    )

    return () => {
      subscription.remove()
    }
  }, [session, verifySession])

  const retryVerification = useCallback(() => {
    if (state.status === 'signed-in') {
      void verifySession(state.session)
    }
  }, [state, verifySession])

  return {
    state,
    verification,
    signIn,
    signOut,
    restoreSession,
    retryVerification,
  }
}
