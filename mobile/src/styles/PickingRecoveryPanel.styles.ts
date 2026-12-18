import { StyleSheet } from 'react-native'

import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    padding: 16,
    paddingBottom: 24,
    gap: 14,
  },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },

  warningIcon: {
    fontSize: 44,
    fontWeight: '800',
    color: colors.warning,
    textAlign: 'center',
  },

  title: {
    fontSize: 21,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },

  description: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.textSecondary,
  },

  label: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  value: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },

  quantity: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.primary,
  },

  requestId: {
    fontSize: 12,
    color: colors.text,
    lineHeight: 19,
  },

  warningBox: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: 10,
    padding: 14,
    gap: 8,
  },

  warningText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.warning,
  },

  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: 10,
    padding: 14,
  },

  errorText: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 20,
  },

  button: {
    minHeight: 52,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },

  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
    textAlign: 'center',
  },

  secondaryButton: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },

  secondaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },

  disabled: {
    opacity: 0.45,
  },

  loading: {
    padding: 24,
    gap: 12,
    alignItems: 'center',
  },
})
