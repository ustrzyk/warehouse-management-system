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
    color: colors.text,
    fontWeight: '700',
  },

  description: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },

  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 16,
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
    justifyContent: 'center',
    alignItems: 'center',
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },

  linkButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loading: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 12,
  },

  errorBox: {
    padding: 14,
    backgroundColor: colors.dangerSoft,
    borderRadius: 10,
  },

  errorText: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 20,
  },

  resultsHeader: {
    gap: 5,
    marginTop: 6,
  },

  detailCode: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.text,
  },

  statusText: {
    fontSize: 14,
    fontWeight: '700',
  },

  label: {
    color: colors.textSecondary,
    fontSize: 12,
  },

  value: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },

  itemCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.background,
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  quantity: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },

  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  pageButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },

  disabled: {
    opacity: 0.4,
  },

  footer: {
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
  },
})
