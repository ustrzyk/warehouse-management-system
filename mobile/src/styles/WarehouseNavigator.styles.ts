import { StyleSheet } from 'react-native'

import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 44,
  },

  toolbar: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  backButton: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    borderRadius: 8,
  },

  backPressed: {
    backgroundColor: colors.primarySoft,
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
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 4,
  },

  tab: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    gap: 3,
  },

  activeTab: {
    backgroundColor: colors.primarySoft,
  },

  tabPressed: {
    opacity: 0.75,
  },

  tabIcon: {
    fontSize: 24,
    color: colors.textSecondary,
  },

  tabTitle: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
  },

  activeText: {
    color: colors.primary,
    fontWeight: '700',
  },
})
