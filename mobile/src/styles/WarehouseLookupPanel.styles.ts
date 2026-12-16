import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  container: {
    gap: 12,
  },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },

  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },

  type: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },

  code: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },

  status: {
    fontSize: 14,
    fontWeight: '700',
  },

  label: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },

  value: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },

  description: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.textSecondary,
  },

  warning: {
    color: colors.warning,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 21,
  },

  error: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '700',
  },

  button: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginTop: 6,
  },

  buttonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },

  secondaryButton: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
})
