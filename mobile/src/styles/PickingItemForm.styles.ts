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
    fontSize: 21,
    fontWeight: '700',
    color: colors.text,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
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
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },

  code: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },

  summary: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },

  quantity: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 6,
  },

  input: {
    minHeight: 56,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
    fontSize: 17,
    color: colors.text,
  },

  quantityInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 60,
    fontSize: 28,
    fontWeight: '700',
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
    paddingHorizontal: 12,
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
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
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
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 14,
    gap: 6,
  },

  optionSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },

  successText: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '700',
  },

  warningBox: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },

  warningText: {
    color: colors.warning,
    fontSize: 13,
    lineHeight: 20,
  },

  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },

  checkbox: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  checkmark: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '700',
  },

  checkboxLabel: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    lineHeight: 21,
  },

  loading: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 10,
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

  submitHint: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.warning,
  },

  disabled: {
    opacity: 0.45,
  },
})
