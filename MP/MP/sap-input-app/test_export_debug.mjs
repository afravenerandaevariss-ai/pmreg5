import { supabase } from './src/lib/supabase.js';
import { getSystemConfig, fetchDailyLogs } from './src/lib/supabaseService.js';
import { validateDailyHours, exportDailyToSAP, DEFAULT_SAP_HEADERS, getEquipmentPlant } from './src/utils/excel.js';

async function testExport() {
  console.log('=== TEST EXPORT DEBUG ===');
  const user = {
    name: 'ANDHI HARTADI',
    plant: '5F01',
    role: 'UNIT'
  };
  const effStartDate = '2026-11-05';
  const effEndDate = '2026-11-05';
  const isUserRole = true;
  const userPlant = user.plant;

  console.log(`User: ${user.name}, Plant: ${user.plant}, Date: ${effStartDate}`);

  // 1. Fetch template_data
  console.log('Fetching template_data (id 3)...');
  const { data: tplData, error: tplErr } = await getSystemConfig('template_data');
  console.log('Template data:', {
    hasData: !!tplData,
    headersLen: tplData?.headers?.length,
    originalDataLen: tplData?.originalData?.length,
    equipmentsLen: tplData?.equipments?.length,
    error: tplErr
  });

  // 2. Fetch master_map (id 2)
  console.log('Fetching master_map (id 2)...');
  const { data: mmData } = await getSystemConfig('master_map');
  const masterMap = new Map();
  if (Array.isArray(mmData)) {
    mmData.forEach(item => {
      if (item && item.equipment) masterMap.set(String(item.equipment).trim(), item);
    });
  }
  console.log('Master map size:', masterMap.size);

  // 3. Fetch master_equipment from DB
  console.log('Fetching master_equipment for 5F01...');
  const { data: dbEqs, error: eqErr } = await supabase.from('master_equipment').select('*').eq('plant', '5F01');
  console.log(`dbEqs count: ${dbEqs?.length}`, 'error:', eqErr);

  // 4. Fetch daily logs for 2026-11
  console.log('Fetching daily logs for 5F01 in 2026-11...');
  const { data: monthLogs, error: logErr } = await fetchDailyLogs('5F01', '2026-11', true);
  console.log('monthLogs keys:', Object.keys(monthLogs || {}));
  const dayLogs = monthLogs?.[effStartDate] || [];
  console.log(`Logs for ${effStartDate}:`, dayLogs.length);

  // 5. Test validation
  console.log('Validating daily hours...');
  const validation = validateDailyHours(
    monthLogs,
    effStartDate,
    effEndDate,
    [],
    ['5F01']
  );
  console.log('Validation result:', validation);

  // 6. Test exportDailyToSAP
  const exportHeaders = (tplData?.headers && Array.isArray(tplData.headers) && tplData.headers.length > 0) ? tplData.headers : DEFAULT_SAP_HEADERS;
  const exportOriginalData = tplData?.originalData || [];
  const exportEquipments = tplData?.equipments
    || dbEqs?.map(r => ({
        eqNum: r.eq_num,
        plant: r.plant,
        description: r.description,
        type: r.eq_type || 'Induk',
        eq_type: r.eq_type || 'Induk',
        induk: r.induk || r.description,
        reading: r.reading || 0,
        functionalLoc: r.functional_loc,
        flDescription: r.fl_description,
        costCenter: r.cost_center
      })) || [];

  console.log('exportEquipments total:', exportEquipments.length);

  const filterTargetEquipments = (equipList, plantList, eqList, role, uPlantStr) => {
    let res = [...equipList];
    const isUser = true;
    if (isUser && uPlantStr) {
      const targetP = String(uPlantStr).trim().toUpperCase();
      res = res.filter(eq => {
        const p = getEquipmentPlant(eq, masterMap, targetP);
        return p === targetP;
      });
    }
    return res;
  };

  let targetEquipments = filterTargetEquipments(exportEquipments, ['5F01'], [], 'UNIT', '5F01');
  console.log('targetEquipments filtered for 5F01:', targetEquipments.length);
  if (targetEquipments.length === 0) {
    targetEquipments = exportEquipments;
    console.log('targetEquipments fallback to all:', targetEquipments.length);
  }

  const exportPayload = {
    date: effEndDate,
    startDate: effStartDate,
    endDate: effEndDate,
    time: '08:00',
    readBy: user.name.substring(0, 12),
    plant: '5F01',
    selectedEqs: [],
    selectedPlants: ['5F01'],
    masterMap
  };

  console.log('Calling exportDailyToSAP...');
  try {
    const wb = exportDailyToSAP(exportHeaders, exportOriginalData, targetEquipments, monthLogs, exportPayload, masterMap);
    console.log('exportDailyToSAP returned successfully! SheetNames:', wb?.SheetNames);
  } catch (err) {
    console.error('CRASH in exportDailyToSAP:', err);
  }
}

testExport().catch(console.error);
