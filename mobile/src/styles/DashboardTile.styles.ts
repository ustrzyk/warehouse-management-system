import { StyleSheet } from 'react-native'

import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  tile: {
    width: '48%',
    minHeight: 132,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    elevation: 1,
  },

  pressed: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },

  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },

  icon: {
    fontSize: 25,
    fontWeight: '700',
    color: colors.primary,
  },

  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 5,
  },

  description: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
})
