import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 44,
  },

  toolbar: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    borderRadius: 10,
  },

  backPressed: {
    backgroundColor: colors.background,
  },

  backIcon: {
    color: colors.primary,
    fontSize: 36,
    lineHeight: 40,
  },

  toolbarTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },

  content: {
    flex: 1,
  },

  bottomBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 24,
  },

  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 3,
  },

  activeTab: {
    backgroundColor: '#eff6ff',
  },

  tabPressed: {
    opacity: 0.75,
  },

  tabIcon: {
    fontSize: 24,
    color: colors.textSecondary,
  },

  tabTitle: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },

  activeText: {
    color: colors.primary,
  },
})
