import { StatusBar } from 'expo-status-bar'

import { useAuthSession } from './src/auth/useAuthSession'

import LoginScreen from './src/screens/LoginScreen'

import SessionScreen
  from './src/screens/SessionScreen'

import SessionLoadingScreen
  from './src/screens/SessionLoadingScreen'

export default function App() {
  const {
    state,
    signIn,
    signOut,
    restoreSession,
  } = useAuthSession()

  function renderScreen() {
    switch (state.status) {
      case 'loading':
        return <SessionLoadingScreen />

      case 'error':
        return (
          <SessionLoadingScreen
            message={state.message}
            onRetry={() => {
              if (state.action === 'logout') {
                void signOut()
              } else {
                void restoreSession()
              }
            }}
            onLogout={
              state.action === 'restore'
                ? () => {
                    void signOut()
                  }
                : undefined
            }
          />
        )

      case 'signed-in':
        return (
          <SessionScreen
            session={state.session}
            onLogout={() => {
              void signOut()
            }}
          />
        )

      case 'signed-out':
        return (
          <LoginScreen
            onLogin={signIn}
          />
        )
    }
  }

  return (
    <>
      {renderScreen()}
      <StatusBar style="dark" />
    </>
  )
}
