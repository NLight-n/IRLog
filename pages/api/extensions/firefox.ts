import type { NextApiRequest, NextApiResponse } from 'next';
import { readFile } from 'fs/promises';
import path from 'path';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const filePath = path.join(
      process.cwd(),
      'public',
      'downloads',
      'clarity-hms-bridge.xpi'
    );
    const fileBuffer = await readFile(filePath);

    res.setHeader('Content-Type', 'application/x-xpinstall');
    res.setHeader(
      'Content-Disposition',
      'inline; filename="clarity-hms-bridge-0.1.4.xpi"'
    );
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(fileBuffer);
  } catch {
    return res.status(404).json({ error: 'Firefox extension package not found' });
  }
}
