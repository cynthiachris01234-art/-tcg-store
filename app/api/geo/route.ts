import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Country from the visitor's IP, so an Australian customer starts on Australia.
export function GET(req: NextRequest) {
  const raw = (req.headers.get('x-vercel-ip-country') || '').toUpperCase();
  const country = /^[A-Z]{2}$/.test(raw) ? raw : null;
  return NextResponse.json({ country });
}
