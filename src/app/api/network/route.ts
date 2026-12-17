import { NextResponse } from 'next/server';
import os from 'os';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const interfaces = os.networkInterfaces();
    let localIp = '127.0.0.1';

    for (const name of Object.keys(interfaces)) {
      const addrs = interfaces[name] || [];
      for (const addr of addrs) {
        if (addr.family === 'IPv4' && !addr.internal) {
          localIp = addr.address;
          // Prefer common home Wi-Fi / LAN subnets
          if (addr.address.startsWith('192.168.') || addr.address.startsWith('10.')) {
            return NextResponse.json({ localIp });
          }
        }
      }
    }

    return NextResponse.json({ localIp });
  } catch {
    return NextResponse.json({ localIp: '127.0.0.1' });
  }
}
