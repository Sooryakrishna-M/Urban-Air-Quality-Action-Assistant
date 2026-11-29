import { NextRequest, NextResponse } from 'next/server';
import { fetchCityAirQuality } from '@/lib/airQuality';

export async function GET(request: NextRequest) {
  const city = request.nextUrl.searchParams.get('city')?.trim() || 'Noida';
  const refresh = request.nextUrl.searchParams.get('refresh') === '1';

  if (city.length > 80) {
    return NextResponse.json(
      { error: 'City query is too long.' },
      { status: 400 }
    );
  }

  try {
    const payload = await fetchCityAirQuality(city, refresh);
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to fetch live air quality data.';
    const status = message.startsWith('No Indian city found') ? 404 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
