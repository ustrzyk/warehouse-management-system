// Opisuję dane i operacje dotyczące użytkowników i dostępu.
export type UserRole =
  | 'Administrator'
  | 'Manager'
  | 'WarehouseWorker'

// Opisuję dane używane w procesie użytkowników i dostępu.
export type LoginRequest = {
  email: string
  password: string
}

// Opisuję dane i operacje dotyczące użytkowników i dostępu.
export type LoginResponse = {
  accessToken: string
  tokenType: string
  expiresAtUtc: string
  fullName: string
  roles: string[]
  mustChangePassword: boolean
}

// Opisuję dane i operacje dotyczące użytkowników i dostępu.
export type CurrentUser = {
  id: string
  email: string
  fullName: string
  roles: string[]
  mustChangePassword: boolean
}

// Opisuję dane i operacje dotyczące użytkowników i dostępu.
export type AuthSession = {
  accessToken: string
  expiresAtUtc: string
  user: CurrentUser
}

// Opisuję dane używane w procesie użytkowników i dostępu.
export type ChangePasswordRequest = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}
