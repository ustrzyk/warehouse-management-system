import { useState } from 'react'

import { StatusBar } from 'expo-status-bar'

import { useAuthSession } from './src/auth/useAuthSession'

import WarehouseNavigator
  from './src/navigation/WarehouseNavigator'

import LoginScreen
  from './src/screens/LoginScreen'

import SessionLoadingScreen
  from './src/screens/SessionLoadingScreen'

import ChangePasswordScreen
  from './src/screens/ChangePasswordScreen'

import SessionVerificationModal
  from './src/components/SessionVerificationModal'

import type {
  AuthSession,
} from './src/types/auth'

type AuthenticatedScreenProps = {
  session: AuthSession
  onLogout: () => Promise<void>
}

function AuthenticatedScreen({
  session,
  onLogout,
}: AuthenticatedScreenProps) {
  const [
    showChangePassword,
    setShowChangePassword,
  ] = useState(false)

  const passwordChangeRequired =
    session.user.mustChangePassword

  if (
    passwordChangeRequired ||
    showChangePassword
  ) {
    return (
      <ChangePasswordScreen
        session={session}
        required={passwordChangeRequired}
        onPasswordChanged={onLogout}
        onSessionInvalid={onLogout}
        onCancel={() => {
          if (!passwordChangeRequired) {
            setShowChangePassword(false)
          }
        }}
        onLogout={() => {
          void onLogout()
        }}
      />
    )
  }

  return (
    <WarehouseNavigator
      session={session}
      onChangePassword={() => {
        setShowChangePassword(true)
      }}
      onLogout={() => {
        void onLogout()
      }}
    />
  )
}

export default function App() {
  const {
    state,
    signIn,
    signOut,
    restoreSession,
    verification,
    retryVerification,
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
          <>
            <AuthenticatedScreen
              key={state.session.user.id}
              session={state.session}
              onLogout={signOut}
            />

            <SessionVerificationModal
              verification={verification}
              onRetry={retryVerification}
              onLogout={() => {
                void signOut()
              }}
            />
          </>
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
