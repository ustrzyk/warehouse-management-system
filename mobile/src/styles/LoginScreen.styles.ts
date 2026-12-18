import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 64,
  },

  logo: {
    width: 88,
    height: 88,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },

  logoText: {
    color: colors.white,
    fontSize: 26,
    fontWeight: '800',
  },

  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },

  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 28,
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

  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },

  description: {
    marginTop: 6,
    marginBottom: 24,
    color: colors.textSecondary,
    fontSize: 14,
  },

  label: {
    color: colors.text,
    fontSize: 14,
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
    marginBottom: 18,
  },

  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    marginBottom: 20,
  },

  passwordInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 15,
  },

  passwordToggle: {
    paddingHorizontal: 12,
    paddingVertical: 14,
  },

  toggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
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
    fontSize: 16,
    fontWeight: '700',
  },

  securityText: {
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 12,
    marginTop: 16,
  },

  errorBox: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: colors.dangerSoft,
    marginBottom: 16,
  },

  errorText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.danger,
  },

  noticeBox: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    marginBottom: 16,
  },

  noticeText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.warning,
  },

  diagnostics: {
    width: '100%',
    maxWidth: 420,
    gap: 16,
    marginTop: 24,
  },

  diagnosticsLink: {
    color: colors.primary,
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 13,
  },

  version: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 24,
  },
})
