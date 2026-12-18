import { StyleSheet } from 'react-native'

import { colors } from '../theme/colors'

export const styles = StyleSheet.create({
  container: {
    gap: 12,
  },

  cameraContainer: {
    height: 280,
    borderRadius: 12,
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
    fontSize: 13,
    textAlign: 'center',
  },

  permissionBox: {
    padding: 16,
    backgroundColor: colors.background,
    borderRadius: 10,
    gap: 12,
  },

  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },

  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },

  button: {
    minHeight: 56,
    backgroundColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  buttonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },

  torchButton: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelButton: {
    minHeight: 52,
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },

  error: {
    color: colors.danger,
    fontSize: 14,
    lineHeight: 21,
  },
})
