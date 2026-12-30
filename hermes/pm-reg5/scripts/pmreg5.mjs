#!/usr/bin/env node
// Usage: node pmreg5.mjs <hm|pengisian|alat> [--plant 5F01] [--bulan 2026-12] [--tanggal 2026-12-23] [--cari boiler]
import { parseArgs } from 'node:util';

const SITE = process.env.PMREG5_SITE || 'https://pmreg5.afratarigan.my.id';
const TOKEN = process.env.PMREG5_BOT_TOKEN;

function fail(error) {
  console.log(JSON.stringify({ ok: false, error }, null, 2));
  process.exitCode = 1;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      plant: { type: 'string' },
      bulan: { type: 'string' },
      tanggal: { type: 'string' },
      cari: { type: 'string' }
    }
  });
  if (positionals.length !== 1) return fail('Pakai satu aksi: hm, pengisian, atau alat.');
  if (!TOKEN) return fail('PMREG5_BOT_TOKEN belum diisi di server Hermes.');

  const url = new URL('/api/bot', SITE);
  url.search = new URLSearchParams({ aksi: positionals[0], ...values });
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}` },
    redirect: 'error',
    signal: AbortSignal.timeout(30000)
  });
  const body = await res.json().catch(() => null);
  if (!body?.ok) return fail(body?.error || `Situs menjawab HTTP ${res.status} tanpa data.`);
  console.log(JSON.stringify(body, null, 2));
}

main().catch((err) => fail(err.message));
