import type { NextApiRequest, NextApiResponse } from 'next';
import { readFile } from 'fs/promises';
import path from 'path';

const GITHUB_XPI_URL =
  'https://raw.githubusercontent.com/NLight-n/ClarityMDT/main/clarity-hms-bridge/downloads/clarity-hms-bridge.xpi';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let fileBuffer: Buffer | null = null;

  try {
    const upstream = await fetch(`${GITHUB_XPI_URL}?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (upstream.ok) {
      fileBuffer = Buffer.from(await upstream.arrayBuffer());
    }
  } catch {
    // Upstream fetch failed; fall back to local package
  }

  if (!fileBuffer) {
    try {
      const filePath = path.join(
        process.cwd(),
        'public',
        'downloads',
        'clarity-hms-bridge.xpi'
      );
      fileBuffer = await readFile(filePath);
    } catch {
      // Local fallback not present
    }
  }

  if (!fileBuffer) {
    return res.status(404).json({ error: 'Firefox extension package not found' });
  }

  res.setHeader('Content-Type', 'application/x-xpinstall');
  res.setHeader(
    'Content-Disposition',
    'inline; filename="clarity-hms-bridge.xpi"'
  );
  res.setHeader('Cache-Control', 'no-cache');
  return res.status(200).send(fileBuffer);
}
