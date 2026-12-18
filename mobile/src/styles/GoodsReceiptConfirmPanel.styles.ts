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
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },

  receiptNumber: {
    color: colors.primary,
    fontSize: 24,
    fontWeight: '800',
  },

  description: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.textSecondary,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 5,
  },

  label: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  value: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },

  itemCard: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },

  productCode: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },

  productName: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },

  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  quantity: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },

  warningBox: {
    backgroundColor: colors.warningSoft,
    borderColor: colors.warningBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },

  warningTitle: {
    color: colors.warning,
    fontSize: 15,
    fontWeight: '700',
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
    paddingVertical: 12,
  },

  checkbox: {
    width: 25,
    height: 25,
    borderRadius: 5,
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

  button: {
    minHeight: 52,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },

  buttonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },

  secondaryButton: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 14,
    textAlign: 'center',
  },

  savingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },

  disabled: {
    opacity: 0.45,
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

  footer: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
})
