import { StyleSheet } from 'react-native'

import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  productInfo: {
    flex: 1,
    gap: 5,
  },

  productCode: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.primary,
  },

  productName: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.text,
  },

  quantityBox: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    backgroundColor: colors.background,
    borderRadius: 10,
  },

  quantity: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },

  unit: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 6,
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

  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },

  locationBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 8,
    marginVertical: 4,
  },

  locationCode: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.primary,
  },

  palletCode: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },

  statusBox: {
    alignSelf: 'flex-start',
    backgroundColor: '#dcfce7',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 4,
  },

  statusText: {
    color: '#15803d',
    fontSize: 12,
    fontWeight: '600',
  },
})
