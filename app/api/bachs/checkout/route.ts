import { NextResponse } from 'next/server';

// Bachs checkout is closed. New payments go through Bold. Confirm and the
// return page stay so a checkout that was already opened can still finish.
export async function GET() {
  return NextResponse.json({ configured: false });
}

export async function POST() {
  return NextResponse.json({ error: 'Bachs is not available. Please pay with Bold.' }, { status: 503 });
}
