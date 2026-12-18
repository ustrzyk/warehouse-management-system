import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  card: {
    padding: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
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
    backgroundColor: '#dbeafe',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  icon: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '800',
  },

  heading: {
    flex: 1,
  },

  code: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },

  subtitle: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },

  chevron: {
    color: colors.primary,
    fontSize: 28,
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
    color: colors.textSecondary,
    fontSize: 12,
  },

  value: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
})
