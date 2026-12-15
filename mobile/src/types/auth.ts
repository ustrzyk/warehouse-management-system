export type UserRole =
  | 'Administrator'
  | 'Manager'
  | 'WarehouseWorker'

export type LoginRequest = {
  email: string
  password: string
}

export type LoginResponse = {
  accessToken: string
  tokenType: string
  expiresAtUtc: string
  fullName: string
  roles: string[]
  mustChangePassword: boolean
}

export type CurrentUser = {
  id: string
  email: string
  fullName: string
  roles: string[]
  mustChangePassword: boolean
}

export type AuthSession = {
  accessToken: string
  expiresAtUtc: string
  user: CurrentUser
}

export type ChangePasswordRequest = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}
