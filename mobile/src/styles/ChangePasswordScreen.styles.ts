import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 64,
  },

  logo: {
    width: 76,
    height: 76,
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
  },

  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 6,
    marginBottom: 24,
  },

  card: {
    width: '100%',
    maxWidth: 420,
    padding: 24,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
  },

  warningBox: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.warningSoft,
    marginBottom: 16,
  },

  warningTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.warning,
    marginBottom: 8,
  },

  description: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },

  account: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginVertical: 16,
  },

  label: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
    marginBottom: 8,
  },

  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    fontSize: 15,
    marginBottom: 16,
  },

  requirements: {
    gap: 7,
    marginBottom: 20,
  },

  requirementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  requirementIcon: {
    color: colors.textSecondary,
    fontSize: 15,
    width: 18,
  },

  requirementText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },

  requirementSuccess: {
    color: colors.success,
  },

  toggleButton: {
    alignSelf: 'flex-end',
    paddingVertical: 8,
    marginBottom: 12,
  },

  toggleText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },

  errorBox: {
    backgroundColor: colors.dangerSoft,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },

  errorText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.danger,
  },

  button: {
    minHeight: 50,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  buttonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },

  secondaryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },

  version: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 24,
    textAlign: 'center',
  },
})
