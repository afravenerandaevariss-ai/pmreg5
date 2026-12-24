import fs from 'fs';
import { requireRole } from './_auth.js';

// Data dasar IK17. Dulu berada di public/ sehingga bisa diunduh tanpa login.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method Not Allowed' });
  if (!(await requireRole(req, res, ['USER', 'UNIT', 'ADMIN', 'DEV', 'TRIAL']))) return;
  const json = fs.readFileSync(new URL('./_data/ik17_parsed_data.json', import.meta.url), 'utf8');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(200).send(json);
}
