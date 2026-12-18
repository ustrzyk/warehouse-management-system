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
    backgroundColor: '#ccfbf1',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  icon: {
    fontSize: 20,
    color: '#0d9488',
    fontWeight: '800',
  },

  heading: {
    flex: 1,
  },

  code: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },

  name: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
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
  },

  activeStatus: {
    backgroundColor: '#dcfce7',
  },

  inactiveStatus: {
    backgroundColor: '#e2e8f0',
  },

  statusText: {
    fontSize: 12,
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
    color: colors.text,
    fontWeight: '600',
  },
})
