import { NextResponse } from 'next/server'

export async function POST() {
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: '/' },
  })
  response.cookies.set('payload-token', '', { path: '/', maxAge: 0 })
  return response
}
