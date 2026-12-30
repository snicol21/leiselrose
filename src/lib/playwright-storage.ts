export function playwrightStorageState(
  token: string,
  base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
) {
  const url = new URL(base)
  return {
    cookies: [
      {
        name: 'payload-token',
        value: token,
        domain: url.hostname,
        path: '/',
        expires: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30,
        httpOnly: true,
        secure: url.protocol === 'https:',
        sameSite: 'Lax' as const,
      },
    ],
    origins: [],
  }
}
