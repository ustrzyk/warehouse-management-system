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

  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },

  description: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.textSecondary,
  },

  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    fontSize: 16,
    color: colors.text,
  },

  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },

  flexButton: {
    flex: 1,
  },

  button: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },

  buttonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14,
  },

  secondaryButton: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },

  secondaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },

  linkButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  filters: {
    flexDirection: 'row',
    gap: 8,
  },

  filterButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },

  filterSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },

  filterSelectedText: {
    color: colors.white,
  },

  loading: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 12,
  },

  errorBox: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.dangerSoft,
  },

  errorText: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 20,
  },

  detailNumber: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },

  status: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },

  statusText: {
    fontSize: 13,
    fontWeight: '700',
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
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },

  palletCode: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: '800',
  },

  itemCard: {
    backgroundColor: colors.background,
    borderRadius: 12,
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
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
  },

  resultsHeader: {
    gap: 5,
    marginTop: 6,
  },

  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  pageButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  disabled: {
    opacity: 0.4,
  },

  footer: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    color: colors.textSecondary,
  },
})
