import { StyleSheet } from 'react-native'

import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  successCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: 16,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },

  successIconBox: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  successIcon: {
    color: colors.success,
    fontSize: 44,
    fontWeight: '800',
  },

  successTitle: {
    color: colors.success,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },

  orderNumber: {
    fontSize: 20,
    color: colors.text,
    fontWeight: '700',
    textAlign: 'center',
  },

  successText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.success,
    textAlign: 'center',
  },

  progressTrack: {
    width: '100%',
    height: 12,
    backgroundColor: colors.border,
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 6,
  },

  progressFill: {
    height: '100%',
    borderRadius: 6,
    backgroundColor: colors.success,
  },

  percentage: {
    color: colors.success,
    fontSize: 32,
    fontWeight: '800',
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
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
  },

  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },

  metric: {
    width: '48%',
    minHeight: 90,
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    justifyContent: 'center',
    gap: 6,
  },

  metricValue: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: '800',
  },

  metricLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 5,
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

  productCard: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },

  productHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  productCheck: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.success,
  },

  productInfo: {
    flex: 1,
    gap: 4,
  },

  productCode: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },

  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  productQuantity: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },

  successLabel: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '700',
  },

  button: {
    minHeight: 52,
    paddingHorizontal: 14,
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
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },

  warningBox: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },

  warningTitle: {
    color: colors.warning,
    fontSize: 16,
    fontWeight: '700',
  },

  warningText: {
    color: colors.warning,
    fontSize: 13,
    lineHeight: 20,
  },
})
