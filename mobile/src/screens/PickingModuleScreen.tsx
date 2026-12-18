import {
  useEffect,
  useState,
} from 'react'

import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'

import {
  getPendingPicking,
} from '../services/durablePickingService'

import type {
  PendingPicking,
} from '../storage/pendingPickingStorage'

import type {
  AuthSession,
} from '../types/auth'

import PickingScreen
  from './PickingScreen'

import PickingRecoveryPanel
  from '../components/PickingRecoveryPanel'

import { colors } from '../theme/colors'

import { styles }
  from '../styles/PickingRecoveryPanel.styles'

type Props = {
  session: AuthSession
  onSessionInvalid: () => void
}

// Stany modułu: sprawdzanie, gotowość, odzyskiwanie przerwanej operacji albo błąd.
type ModuleState =
  | { status: 'loading' }
  | {
      status: 'ready'
      orderId?: number
    }
  | {
      status: 'recovery'
      pending: PendingPicking
    }
  | {
      status: 'error'
      message: string
    }

// Przed kompletacją sprawdzam, czy nie wisi jakaś niedokończona operacja do odzyskania.
export default function PickingModuleScreen({
  session,
  onSessionInvalid,
}: Props) {
  const [state, setState] =
    useState<ModuleState>({
      status: 'loading',
    })

  // Zwiększam ten licznik, gdy chcę ponownie sprawdzić oczekujące operacje.
  const [attempt, setAttempt] =
    useState(0)

  // Pobieram oczekującą kompletację z pamięci; po odmontowaniu ignoruję wynik.
  useEffect(() => {
    let cancelled = false

    async function checkPending() {
      try {
        const pending =
          await getPendingPicking()

        if (cancelled) {
          return
        }

        if (pending) {
          setState({
            status: 'recovery',
            pending,
          })
        } else {
          setState({
            status: 'ready',
          })
        }
      } catch (error) {
        if (cancelled) {
          return
        }

        setState({
          status: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Nie można sprawdzić ' +
                'oczekujących operacji.',
        })
      }
    }

    void checkPending()

    return () => {
      cancelled = true
    }
  }, [session.user.id, attempt])

  // Wracam do ładowania i wymuszam ponowne sprawdzenie zaległych operacji.
  function reloadPending() {
    setState({
      status: 'loading',
    })

    setAttempt(previous => previous + 1)
  }

  // Gdy nic nie wisi, od razu pokazuję właściwy ekran kompletacji.
  if (state.status === 'ready') {
    return (
      <PickingScreen
        token={session.accessToken}
        userId={session.user.id}
        initialOrderId={state.orderId}
        onRecoveryRequired={reloadPending}
        onSessionInvalid={onSessionInvalid}
      />
    )
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={
        styles.container
      }
    >
      {state.status === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator
            color={colors.primary}
            size="large"
          />

          <Text style={styles.description}>
            Sprawdzanie oczekujących
            operacji kompletacji...
          </Text>
        </View>
      ) : state.status === 'recovery' ? (
        <PickingRecoveryPanel
          token={session.accessToken}
          userId={session.user.id}
          pending={state.pending}
          onSessionInvalid={onSessionInvalid}
          onResolved={orderId => {
            setState({
              status: 'ready',
              orderId,
            })
          }}
        />
      ) : (
        <View style={styles.card}>
          <Text style={styles.title}>
            Nie można rozpocząć kompletacji
          </Text>

          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {state.message}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={reloadPending}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Sprawdź ponownie
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  )
}
