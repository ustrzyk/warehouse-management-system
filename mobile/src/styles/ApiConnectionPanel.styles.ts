import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  container: {
    gap: 12,
  },

  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },

  address: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  button: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },

  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  buttonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },

  result: {
    gap: 5,
  },

  success: {
    color: colors.success,
    fontSize: 15,
    fontWeight: '700',
  },

  error: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '700',
  },

  info: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
})
