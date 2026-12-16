import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
  },

  header: {
    backgroundColor: colors.text,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 26,
  },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },

  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  logoText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '800',
  },

  brand: {
    flex: 1,
  },

  brandTitle: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
  },

  brandSubtitle: {
    color: '#bfdbfe',
    fontSize: 12,
    marginTop: 3,
  },

  welcome: {
    color: colors.white,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
  },

  roles: {
    color: '#bfdbfe',
    fontSize: 14,
  },

  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
  },

  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4ade80',
  },

  sessionText: {
    color: '#dcfce7',
    fontSize: 12,
    fontWeight: '600',
  },

  expiration: {
    color: '#bfdbfe',
    fontSize: 12,
    marginTop: 6,
  },

  content: {
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 16,
  },

  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },

  sectionDescription: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: 20,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  warning: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#fffbeb',
    marginBottom: 16,
  },

  warningText: {
    color: colors.warning,
    fontSize: 14,
    lineHeight: 20,
  },

  footer: {
    color: colors.textSecondary,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
  },
})
