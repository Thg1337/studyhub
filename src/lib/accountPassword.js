export const MIN_ACCOUNT_PASSWORD = 10
export const MAX_ACCOUNT_PASSWORD_BYTES = 72

export function validNewPassword(password) {
  return typeof password === 'string' && [...password].length >= MIN_ACCOUNT_PASSWORD &&
    new TextEncoder().encode(password).length <= MAX_ACCOUNT_PASSWORD_BYTES &&
    !password.includes('\u0000')
}
