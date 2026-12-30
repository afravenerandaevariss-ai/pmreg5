import { getSystemConfig } from '../src/lib/supabaseService.js';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const waConfig = (await getSystemConfig(12)) || {};
    let targetPhone = req.query.target || req.body?.target || waConfig.targetPhone;
    const provider = req.query.provider || req.body?.provider || waConfig.provider || 'gowa';
    // SAFETY: Use env-based app URL, not hardcoded PROD URL.
    const baseUrl = process.env.VITE_APP_BASE_URL
      || process.env.VITE_SUPABASE_URL
      || 'https://devpmreg5.afratarigan.my.id';
    const PROD_GROUP_JIDS = ['120363041780234935@g.us'];
    const isDev = process.env.VITE_APP_ENV === 'dev' ||
                  process.env.NODE_ENV === 'development' ||
                  (baseUrl && baseUrl.includes('dev'));

    if (isDev) {
      const devTarget = process.env.DEV_TARGET_WA;
      const isTargetingProd = !targetPhone || PROD_GROUP_JIDS.some(id => String(targetPhone).includes(id));
      if (isTargetingProd) {
        if (devTarget && !PROD_GROUP_JIDS.some(id => devTarget.includes(id))) {
          targetPhone = devTarget;
        } else {
          return res.status(200).json({
            success: true,
            devSafetyGuard: true,
            message: '[DEV SAFETY GUARD] Pengiriman screenshot ke grup PROD diblokir pada mode DEV.'
          });
        }
      }
    } else if (!targetPhone) {
      targetPhone = '120363041780234935@g.us';
    }

    // 1. Use Microlink API to take HD screenshot
    // Add timestamp to bust Microlink cache and ensure fresh data is captured
    const timestamp = Date.now();
    const targetUrl = encodeURIComponent(`${baseUrl}/?hideNav=true&tab=vehicle&screenshotMode=true&t=${timestamp}`);
    const microlinkUrl = `https://api.microlink.io/?url=${targetUrl}&force=true&screenshot=true&meta=false&waitForSelector=%23data-ready&waitForTimeout=35000&viewport.width=1400&viewport.height=4000&viewport.deviceScaleFactor=2&element=%23excel-report-sheet`;
    
    console.log('Fetching screenshot from Microlink...');
    const microRes = await fetch(microlinkUrl);
    if (!microRes.ok) throw new Error('Failed to capture screenshot via Microlink');
    const microData = await microRes.json();
    const imageUrl = microData.data?.screenshot?.url;
    
    if (!imageUrl) throw new Error('Screenshot URL not returned by Microlink');
    
    console.log('Screenshot URL:', imageUrl);

    // 2. Fetch the image
    const imgRes = await fetch(imageUrl);
    const arrayBuffer = await imgRes.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: 'image/png' });

    // Generate caption locally to match exact requested format
    const now = new Date();
    const optionsDate = { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric' };
    const optionsTime = { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false };
    const dateParts = new Intl.DateTimeFormat('id-ID', optionsDate).formatToParts(now);
    const dayStr = dateParts.find(p => p.type === 'day').value;
    const monthStr = dateParts.find(p => p.type === 'month').value;
    const yearStr = dateParts.find(p => p.type === 'year').value;
    const dateFormatted = `${dayStr}/${monthStr}/${yearStr}`;
    const timeFormatted = new Intl.DateTimeFormat('id-ID', optionsTime).format(now).replace(':', '.');
    
    let textCaption = `*Monitoring Transaksi Logbook tanggal 1 s.d ${dateFormatted} ${timeFormatted}*\n*REGIONAL 5*\n\n`;

    let dispatchResult = { success: false, detail: null };
    const apiToken = req.query.token || req.body?.token || waConfig.apiToken || process.env.FONNTE_TOKEN;
    const gowaUrl = req.query.gowaUrl || waConfig.gowaUrl || 'https://gowa.afratarigan.my.id';
    const gowaUser = req.query.gowaUser || waConfig.gowaUser || 'admin';
    const gowaPass = req.query.gowaPass || waConfig.gowaPass || process.env.GOWA_PASS;

    if (provider === 'gowa') {
      const authHeader = 'Basic ' + Buffer.from(`${gowaUser}:${gowaPass}`).toString('base64');
      // Target device: 6285135734210@s.whatsapp.net (Plant Maintenance)
      let targetDevice = req.query.device || waConfig.gowaDevice || process.env.GOWA_DEVICE || '6285135734210@s.whatsapp.net';
      let deviceId = targetDevice;

      try {
        const devRes = await fetch(`${gowaUrl}/devices`, { headers: { 'Authorization': authHeader } });
        if (devRes.ok) {
          const devData = await devRes.json();
          const targetStr = String(targetDevice).toLowerCase();
          const matchedDev = (devData.results || []).find(d =>
            (d.jid && (d.jid.toLowerCase() === targetStr || d.jid.includes('6285135734210'))) ||
            (d.id && d.id.toLowerCase() === targetStr) ||
            (d.display_name && targetStr && d.display_name.toLowerCase().includes('plant maintenance'))
          );
          if (matchedDev) {
            deviceId = matchedDev.jid || matchedDev.id;
          } else {
            const activeDev = (devData.results || []).find(d => d.state === 'logged_in');
            if (activeDev) deviceId = activeDev.jid || activeDev.id;
          }
        }
      } catch (e) {
        console.warn('Could not fetch active GoWA device list:', e.message);
      }

      let formattedPhone = targetPhone;
      if (targetPhone.includes('@g.us')) {
        formattedPhone = targetPhone.trim();
      } else {
        const cleanPhone = targetPhone.replace(/[^0-9]/g, '');
        formattedPhone = cleanPhone.startsWith('0') ? '62' + cleanPhone.substring(1) : cleanPhone;
      }

      // Send Image to GoWA using FormData as a file to guarantee HD
      const formData = new FormData();
      formData.append('phone', formattedPhone);
      formData.append('caption', textCaption);
      formData.append('image', blob, 'screenshot.png'); // GoWA uses 'image' for regular photos
      formData.append('is_hd', 'true');
      formData.append('compress', 'false');

      const gowaRes = await fetch(`${gowaUrl}/send/image?device_id=${encodeURIComponent(deviceId)}`, {
        method: 'POST',
        headers: {
          'Authorization': authHeader
        },
        body: formData
      });

      const gowaData = await gowaRes.json();
      dispatchResult = {
        success: gowaData.code === 'SUCCESS',
        detail: gowaData
      };
      
    } else {
      // Fallback to Fonnte
      const formData = new URLSearchParams();
      formData.append('target', targetPhone);
      formData.append('message', textCaption);
      formData.append('countryCode', '62');
      
      const apiRes = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: { 'Authorization': apiToken },
        body: formData
      });
      const apiData = await apiRes.json();
      dispatchResult = { success: apiData.status === true || apiData.status === 'true', detail: apiData };
    }

    return res.status(200).json({
      success: true,
      message: `Image Screenshot sent to ${targetPhone}`,
      dispatchResult,
      screenshotUrl: imageUrl,
      microlinkUrl: microlinkUrl,
      target: targetPhone,
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    console.error('Error generating/sending screenshot:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}
