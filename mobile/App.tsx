import {
  useEffect,
  useState,
} from 'react'

import { AppState } from 'react-native'
import { StatusBar } from 'expo-status-bar'

import LoginScreen from './src/screens/LoginScreen'

import SessionScreen
  from './src/screens/SessionScreen'

import type {
  AuthSession,
} from './src/types/auth'

export default function App() {
  const [session, setSession] =
    useState<AuthSession | null>(null)

  useEffect(() => {
    if (!session) {
      return
    }

    const expiresAt = Date.parse(session.expiresAtUtc)
    let timer: ReturnType<typeof setTimeout>

    function checkExpiration() {
      clearTimeout(timer)

      const remaining = expiresAt - Date.now()

      if (remaining <= 0) {
        setSession(null)
        return
      }

      timer = setTimeout(
        checkExpiration,
        Math.min(remaining, 2_147_483_647),
      )
    }

    checkExpiration()

    const subscription = AppState.addEventListener(
      'change',
      state => {
        if (state === 'active') {
          checkExpiration()
        }
      },
    )

    return () => {
      clearTimeout(timer)
      subscription.remove()
    }
  }, [session])

  return (
    <>
      {session ? (
        <SessionScreen
          session={session}
          onLogout={() => setSession(null)}
        />
      ) : (
        <LoginScreen onLogin={setSession} />
      )}

      <StatusBar style="dark" />
    </>
  )
}
