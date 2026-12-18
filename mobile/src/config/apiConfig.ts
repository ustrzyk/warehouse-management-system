const baseUrl =
  process.env.EXPO_PUBLIC_API_URL
    ?.trim()
    .replace(/\/+$/, '') ?? ''

// Udostępniam wspólne dane dotyczące systemu magazynowego.
export const apiConfig = {
  baseUrl,
  timeoutMs: 15000,
} as const

// Pobieram dane dotyczące systemu magazynowego.
export function getApiBaseUrl(): string {
  let url: URL

  try {
    url = new URL(apiConfig.baseUrl)
  } catch {
    throw new Error(
      'Nie skonfigurowano prawidłowego adresu API.',
    )
  }

  if (
    url.protocol !== 'https:' ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/'
  ) {
    throw new Error(
      'Adres backendu musi być prawidłowym adresem HTTPS.',
    )
  }

  return url.origin
}
