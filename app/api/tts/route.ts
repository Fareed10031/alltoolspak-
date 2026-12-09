import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const tl = (req.nextUrl.searchParams.get('tl') || 'en').trim();
    const q = (req.nextUrl.searchParams.get('q') || '').trim();

    if (!q || q.length > 220) {
      return NextResponse.json({ error: 'Text chunk must be 1 to 220 characters' }, { status: 400 });
    }
    if (!/^[a-zA-Z]{2,3}(-[a-zA-Z]{2,4})?$/.test(tl)) {
      return NextResponse.json({ error: 'Invalid language code' }, { status: 400 });
    }

    const upstreamUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(
      tl
    )}&client=tw-ob&q=${encodeURIComponent(q)}`;

    const upstreamRes = await fetch(upstreamUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/',
      },
    });

    if (!upstreamRes.ok) {
      return NextResponse.json({ error: 'TTS upstream unavailable' }, { status: 502 });
    }

    const audioBuffer = await upstreamRes.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to synthesize audio' }, { status: 502 });
  }
}
