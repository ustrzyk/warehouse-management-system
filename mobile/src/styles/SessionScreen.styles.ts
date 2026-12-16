import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },

  logo: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  logoText: {
    color: colors.white,
    fontSize: 24,
    fontWeight: '800',
  },

  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 28,
  },

  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    elevation: 3,
  },

  success: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 14,
  },

  welcome: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 22,
  },

  label: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 10,
    marginBottom: 5,
  },

  value: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 20,
  },

  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },

  secondaryButton: {
    marginTop: 24,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryPressed: {
    backgroundColor: colors.background,
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },

  warningText: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 20,
  },

  logoutButton: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },

  logoutText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 15,
  },
})
