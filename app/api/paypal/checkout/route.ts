import { NextResponse } from 'next/server';

// PayPal checkout is closed. New payments go through Bold. This route stays
// so an old checkout page gets a clear error instead of a missing endpoint.
export async function GET() {
  return NextResponse.json({ configured: false });
}

export async function POST() {
  return NextResponse.json({ error: 'PayPal is not available. Please pay with Bold.' }, { status: 503 });
}
