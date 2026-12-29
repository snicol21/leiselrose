import { NextResponse } from 'next/server'
import { getPayloadClient } from '@/lib/payload'
import { optOutPhone } from '@/lib/sms'
import { isStopMessage, isTapHintReply } from '@/lib/sms-templates'
import twilio from 'twilio'
import { buildOkReply, GENERIC_SMS_REPLY } from '@/lib/sms-inbound-reply'

function twiml(message: string) {
  return new NextResponse(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${message}</Message></Response>`, {
    headers: { 'Content-Type': 'text/xml' },
  })
}

export async function POST(request: Request) {
  const form = await request.formData()
  const from = String(form.get('From') || '')
  const body = String(form.get('Body') || '')

  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim()
  if (authToken) {
    const signature = request.headers.get('x-twilio-signature') || ''
    const url = process.env.NEXT_PUBLIC_APP_URL
      ? `${process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/api/twilio/inbound`
      : request.url
    const params: Record<string, string> = {}
    form.forEach((value, key) => {
      params[key] = String(value)
    })
    const valid = twilio.validateRequest(authToken, signature, url, params)
    if (!valid) {
      return NextResponse.json({ error: 'Invalid Twilio signature.' }, { status: 403 })
    }
  }

  if (!isStopMessage(body)) {
    if (isTapHintReply(body)) {
      try {
        const payload = await getPayloadClient()
        const reply = await buildOkReply(payload, from)
        return twiml(
          reply
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;'),
        )
      } catch (error) {
        console.error('[sms] Could not build inbound OK reply', error)
        return twiml(GENERIC_SMS_REPLY)
      }
    }
    return twiml('Leisel Rose studio received your message.')
  }

  const payload = await getPayloadClient()
  await optOutPhone(payload, from)
  return twiml('You are opted out of Leisel Rose texts. Reply START if you want reminders again later.')
}
