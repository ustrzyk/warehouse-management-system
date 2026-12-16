import { StyleSheet } from 'react-native'
import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  container: {
    gap: 12,
  },

  cameraContainer: {
    height: 280,
    borderRadius: 16,
    backgroundColor: '#111827',
    overflow: 'hidden',
  },

  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scanFrame: {
    width: '82%',
    height: 140,
    borderWidth: 3,
    borderColor: '#4ade80',
    borderRadius: 12,
    justifyContent: 'center',
  },

  scanLine: {
    height: 2,
    backgroundColor: '#ef4444',
    marginHorizontal: 8,
  },

  cameraHint: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#00000099',
  },

  cameraHintText: {
    color: colors.white,
    fontSize: 12,
    textAlign: 'center',
  },

  permissionBox: {
    padding: 16,
    backgroundColor: colors.background,
    borderRadius: 12,
    gap: 12,
  },

  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },

  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },

  button: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },

  buttonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },

  torchButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },

  error: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 20,
  },
})
