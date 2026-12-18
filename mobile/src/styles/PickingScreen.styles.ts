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

  cardPressed: {
    backgroundColor: colors.primarySoft,
  },

  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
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

  label: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  value: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },

  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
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
    minHeight: 50,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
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
    textAlign: 'center',
  },

  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  filterButton: {
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  filterSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },

  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },

  filterSelectedText: {
    color: colors.white,
  },

  orderNumber: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },

  chevron: {
    fontSize: 30,
    color: colors.primary,
  },

  statusBox: {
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

  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  progressValue: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.text,
  },

  percentage: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
  },

  progressTrack: {
    height: 10,
    backgroundColor: colors.border,
    borderRadius: 5,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 5,
  },

  progressCompleted: {
    backgroundColor: colors.success,
  },

  itemCard: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },

  itemCompleted: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successBorder,
  },

  productCode: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },

  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  remainingQuantity: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },

  successText: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '700',
  },

  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  loading: {
    alignItems: 'center',
    paddingVertical: 30,
    gap: 12,
  },

  errorText: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 20,
  },

  disabled: {
    opacity: 0.45,
  },

  footer: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,
  },
})
