import { StyleSheet } from 'react-native'

import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },

  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },

  description: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.textSecondary,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginTop: 6,
  },

  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: 14,
    fontSize: 17,
  },

  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  flexButton: {
    flex: 1,
  },

  button: {
    minHeight: 58,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },

  secondaryButton: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },

  option: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
    gap: 5,
  },

  selectedOption: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },

  optionCode: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },

  value: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },

  selectedProduct: {
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: 12,
    padding: 14,
    backgroundColor: colors.successSoft,
    gap: 10,
  },

  success: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.success,
  },

  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  quantityInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 60,
    fontSize: 28,
    fontWeight: '700',
  },

  unit: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
  },

  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },

  disabled: {
    opacity: 0.45,
  },

  errorBox: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: 10,
    backgroundColor: colors.dangerSoft,
  },

  errorText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.danger,
  },

  submitHint: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.warning,
  },

  footer: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,
    textAlign: 'center',
  },
})
