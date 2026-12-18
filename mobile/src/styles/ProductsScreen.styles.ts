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
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },

  secondaryButton: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },

  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 44,
  },

  filterLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },

  linkButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loading: {
    paddingVertical: 32,
    alignItems: 'center',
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

  resultsHeader: {
    gap: 5,
    marginTop: 6,
  },

  detailCode: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },

  productName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 28,
  },

  statusText: {
    fontSize: 14,
    fontWeight: '700',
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

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 5,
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
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },

  disabled: {
    opacity: 0.4,
  },

  footer: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
    textAlign: 'center',
  },
})
