import { useCallback, useState } from 'react'

import { View } from 'react-native'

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

import { styles } from './src/styles/App.styles'

type AuthenticatedScreenProps = {
  session: AuthSession
  onLogout: () => Promise<void>
  onPasswordChanged: () => Promise<void>
  onSessionInvalid: () => Promise<void>
}

// Ekran po zalogowaniu: nawigator magazynu i ewentualna zmiana hasła.
function AuthenticatedScreen({
  session,
  onLogout,
  onPasswordChanged,
  onSessionInvalid,
}: AuthenticatedScreenProps) {
  const [
    showChangePassword,
    setShowChangePassword,
  ] = useState(false)

  // Gdy backend wymusza zmianę hasła, nie puszczam użytkownika dalej.
  const passwordChangeRequired =
    session.user.mustChangePassword

  // Zamykam ekran zmiany hasła tylko wtedy, gdy zmiana nie jest obowiązkowa.
  const closeChangePassword = useCallback(() => {
    if (!passwordChangeRequired) {
      setShowChangePassword(false)
    }
  }, [passwordChangeRequired])

  const changePasswordScreen = (
    <ChangePasswordScreen
      session={session}
      required={passwordChangeRequired}
      onPasswordChanged={onPasswordChanged}
      onSessionInvalid={onSessionInvalid}
      onCancel={closeChangePassword}
      onLogout={() => {
        void onLogout()
      }}
    />
  )

  if (passwordChangeRequired) {
    return changePasswordScreen
  }

  // The navigator stays mounted so cancelling returns to the screen
  // the password change was opened from.
  return (
    <View style={styles.root}>
      <View
        style={[
          styles.root,
          showChangePassword && styles.hidden,
        ]}
      >
        <WarehouseNavigator
          session={session}
          onChangePassword={() => {
            setShowChangePassword(true)
          }}
          onLogout={() => {
            void onLogout()
          }}
          onSessionInvalid={() => {
            void onSessionInvalid()
          }}
        />
      </View>

      {showChangePassword && changePasswordScreen}
    </View>
  )
}

// Główny komponent: na podstawie stanu sesji wybieram, który ekran pokazać.
export default function App() {
  const {
    state,
    signIn,
    signOut,
    invalidateSession,
    completePasswordChange,
    restoreSession,
    verification,
    retryVerification,
  } = useAuthSession()

  function renderScreen() {
    switch (state.status) {
      case 'loading':
        return <SessionLoadingScreen />

      // Przy błędzie ponawiam akcję, która padła: wylogowanie albo odtworzenie sesji.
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
              onPasswordChanged={() =>
                completePasswordChange(
                  state.session.user.email,
                )
              }
              onSessionInvalid={() =>
                invalidateSession(
                  state.session.user.email,
                )
              }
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
            notice={state.notice}
            initialEmail={state.email}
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
