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

  productCode: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.primary,
  },

  productName: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },

  warehouseBox: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 12,
    gap: 5,
  },

  label: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  warehouseCode: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },

  metrics: {
    flexDirection: 'row',
    gap: 6,
  },

  metric: {
    flex: 1,
    minWidth: 0,
    minHeight: 95,
    borderRadius: 10,
    padding: 8,
    justifyContent: 'center',
    gap: 5,
  },

  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },

  metricValue: {
    fontSize: 20,
    fontWeight: '800',
  },

  physicalMetric: {
    backgroundColor: colors.primarySoft,
  },

  physicalValue: {
    color: colors.primary,
  },

  reservedMetric: {
    backgroundColor: colors.warningSoft,
  },

  reservedValue: {
    color: '#b45309',
  },

  freeMetric: {
    backgroundColor: colors.successSoft,
  },

  freeValue: {
    color: '#15803d',
  },

  shortageMetric: {
    backgroundColor: colors.dangerSoft,
  },

  shortageValue: {
    color: colors.danger,
  },

  unit: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  stockBar: {
    flexDirection: 'row',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: colors.border,
  },

  reservedBar: {
    backgroundColor: colors.warning,
  },

  freeBar: {
    backgroundColor: colors.success,
  },

  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },

  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },

  statusBox: {
    borderRadius: 8,
    padding: 12,
  },

  successBox: {
    backgroundColor: '#dcfce7',
  },

  warningBox: {
    backgroundColor: '#fef3c7',
  },

  shortageBox: {
    backgroundColor: '#fee2e2',
  },

  statusText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
})
