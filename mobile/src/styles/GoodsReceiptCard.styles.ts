import { StyleSheet } from 'react-native'

import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    elevation: 1,
  },

  pressed: {
    backgroundColor: colors.primarySoft,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
  },

  icon: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
  },

  heading: {
    flex: 1,
  },

  number: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },

  subtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },

  chevron: {
    fontSize: 28,
    color: colors.primary,
  },

  status: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },

  statusText: {
    fontSize: 12,
    fontWeight: '700',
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

  generated: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
  },
})
