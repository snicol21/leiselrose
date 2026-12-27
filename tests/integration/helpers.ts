import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import {
  INTEGRATION_CLIENT_PHONE,
  INTEGRATION_CREDENTIALS_FILE,
  INTEGRATION_STAFF_EMAIL,
  INTEGRATION_STAFF_PASSWORD,
} from '../../src/lib/integration-fixtures'

export type IntegrationCredentials = {
  staffEmail: string
  staffPassword: string
  clientEmail: string
  clientPhone: string
  staffCookie: string
  storageState: string
  clientId: number
  otherClientId: number
}

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

export function loadCredentials(): IntegrationCredentials {
  const file = path.resolve(process.cwd(), INTEGRATION_CREDENTIALS_FILE)
  return JSON.parse(readFileSync(file, 'utf8')) as IntegrationCredentials
}

export function tinyPng(): Buffer {
  return TINY_PNG
}

export function tinyMp4(): Buffer {
  const outfile = path.join('/tmp', `itest-upload-${Date.now()}.mp4`)
  const result = spawnSync(
    'ffmpeg',
    ['-y', '-f', 'lavfi', '-i', 'color=c=0xC96B78:s=320x480:d=1', '-pix_fmt', 'yuv420p', outfile],
    { encoding: 'utf8' },
  )
  if (result.status !== 0) {
    throw new Error(`ffmpeg could not create an upload clip: ${result.stderr || result.stdout}`)
  }
  return readFileSync(outfile)
}

export async function staffLogin(request: APIRequestContext) {
  const response = await request.post('/api/auth/login', {
    data: { email: INTEGRATION_STAFF_EMAIL, password: INTEGRATION_STAFF_PASSWORD },
  })
  expect(response.ok(), 'staff password login').toBeTruthy()
  return response
}

export async function readCapturedCode(request: APIRequestContext, to: string) {
  const response = await request.get(`/api/test/outbound?to=${encodeURIComponent(to)}&kind=login`)
  if (!response.ok()) return ''
  const data = (await response.json()) as { code?: string | null; latest?: { capturedAt?: string } | null }
  return data.code || ''
}

export async function waitForCapturedCode(request: APIRequestContext, to: string, previousCode = '') {
  let code = ''
  await expect
    .poll(async () => {
      code = await readCapturedCode(request, to)
      if (!code || code === previousCode) return ''
      return code
    })
    .toMatch(/^\d{6}$/)
  return code
}

export async function clientOtpLogin(page: Page, phone = INTEGRATION_CLIENT_PHONE) {
  await page.goto('/login', { waitUntil: 'load' })
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  const digits = phone.replace(/\D/g, '').slice(-10)
  await page.locator('#phone').click()
  await page.locator('#phone').pressSequentially(digits, { delay: 20 })
  await expect(page.locator('#phone')).toHaveValue('(801) 555-0199')
  const previousCode = await readCapturedCode(page.request, phone)
  await page.getByRole('button', { name: 'Text me a code' }).click()
  try {
    await expect(page.locator('#code')).toBeVisible({ timeout: 8_000 })
  } catch {
    await page.waitForTimeout(31_000)
    await page.getByRole('button', { name: 'Text me a code' }).click()
    await expect(page.locator('#code')).toBeVisible()
  }
  let code = ''
  try {
    code = await waitForCapturedCode(page.request, phone, previousCode)
  } catch {
    await page.waitForTimeout(31_000)
    await page.getByRole('button', { name: /Resend code|Text me a code/ }).click()
    code = await waitForCapturedCode(page.request, phone, previousCode)
  }
  await page.locator('#code').fill(code)
  await expect(page).toHaveURL(/\/my-nails/)
}
