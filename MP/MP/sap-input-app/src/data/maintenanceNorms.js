/**
 * Official Plant Maintenance Running-Hour (HM) & Preventive Maintenance Norms.
 * Precedence: NORMA & FISIK RKAP 2027.pdf (Bidang Tekpol, Hal. 62-94) takes precedence
 * for overlapping hour thresholds; norma tekpol.pdf (PDK Bidang Teknik, Hal. 26-56)
 * supplements additional component lifespans, lubrication intervals, and periodic PM tasks.
 */

export const NORM_SOURCES = {
  RKAP_2027: 'NORMA & FISIK RKAP 2027 (Bidang Tekpol)',
  TEKPOL: 'Norma Tekpol (PDK Bidang Teknik)',
};

export const MAINTENANCE_NORM_CATEGORIES = [
  {
    id: 'screw_press',
    name: 'Screw Press',
    station: 'Stasiun Kempa (Pressing)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'sp_rebuild', task: 'Rebuild Screw', intervalHm: 400, minHm: 300, maxHm: 400, type: 'replacement', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'sp_worm', task: 'Penggantian Screw Worm', intervalHm: 1000, minHm: 750, maxHm: 1000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'sp_cylinder', task: 'Penggantian Press Cylinder / Press Cage', intervalHm: 1800, minHm: 1200, maxHm: 1800, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'sp_hyd_pump', task: 'Servis / Penggantian Pompa Hydraulic', intervalHm: 1500, type: 'replacement', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'sp_worm_len', task: 'Penggantian Worm Lengthening', intervalHm: 2000, minHm: 1500, maxHm: 2000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'sp_cone_guide', task: 'Penggantian Cone Guide', intervalHm: 2000, minHm: 1500, maxHm: 2000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'sp_reducer_gb', task: 'Servis Reducer Gear Box', intervalHm: 2000, type: 'overhaul', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'sp_int_gear_oil', task: 'Ganti Pelumas Intermediate Gear', intervalHm: 2500, type: 'lubrication', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'sp_gb_seal', task: 'Bearing Gearbox & Seal Gear Box', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'sp_adj_cone', task: 'Penggantian Adjusting Cone', intervalHm: 4800, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'sp_bearing', task: 'Penggantian Bearing Screw Press', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'sp_gb_oil', task: 'Ganti Oli Gear Box', intervalHm: 5000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'sp_hyd_oil', task: 'Ganti Oli Hydraulic Pump', intervalHm: 10000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'sp_coupling', task: 'Penggantian Coupling Pressan', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'sp_gearbox', task: 'Penggantian Gear Box Screw Press', intervalHm: 40000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 90' },
      { id: 'sp_body', task: 'Penggantian Body Screw Press', intervalHm: 60000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 90' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas gear box dan hydraulic', 'Periksa kebocoran minyak/uap', 'Tambah grease wiring pipe', 'Lumasi chain sprocket'] },
      { frequency: 'Mingguan', tasks: ['Stel ketegangan V-Belt'] },
      { frequency: 'Bulanan / Triwulan', tasks: ['1 bln (A): Periksa keausan', '3 bln (B): Grease bearing screw', '6 bln (C): Periksa perforated feed screw', '6 bln: Ganti minyak hydraulic dan filter'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti minyak pelumas gear box dan periksa bearing-bearing', '2 tahun: Ganti bearing-bearing dan servis electromotor'] },
    ],
  },
  {
    id: 'digester',
    name: 'Digester',
    station: 'Stasiun Kempa (Pressing)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'dig_arm_sl', task: 'Penggantian Digester Arm (Short & Long)', intervalHm: 600, type: 'replacement', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'dig_speed_red', task: 'Servis Gear Box Speed Reducer', intervalHm: 1500, type: 'overhaul', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'dig_wear_liner', task: 'Periksa / Ganti Bottom Wear Plate & Wear Liner', intervalHm: 2400, type: 'replacement', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'dig_base_arm', task: 'Penggantian Base Digesting Arm', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'dig_gb_seal', task: 'Bearing Gearbox & Seal Gear Box', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'dig_int_arm', task: 'Penggantian Intermediate Digesting Arm', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'dig_gb_bearing', task: 'Penggantian Bearing Gear Box Digester', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'dig_gb_oil', task: 'Ganti Oli Gear Box', intervalHm: 5000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'dig_hydro_cpl', task: 'Penggantian / Overhaul Hydro Flow Coupling', intervalHm: 10000, type: 'overhaul', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'dig_btm_plate', task: 'Penggantian Bottom Wearing Plate', intervalHm: 20000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'dig_as_bearing', task: 'Penggantian Bearing As Digester', intervalHm: 20000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'dig_gearbox', task: 'Penggantian Gear Box Digester', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 90' },
      { id: 'dig_shaft', task: 'Penggantian As Digester', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 90' },
      { id: 'dig_slyte', task: 'Penggantian Slyte Plate Digester', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 90' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas gear box', 'Tambah grease bottom bearing', 'Periksa kebocoran steam, minyak sawit, dan packing'] },
      { frequency: 'Mingguan', tasks: ['Periksa baut-baut stirring arm', 'Ikat packing pada stop push button bearing', 'Periksa pipa pemanas (steam trapping system)', 'Stel V-Belt'] },
      { frequency: 'Bulanan / Semester', tasks: ['1 bln (A): Periksa stirring arm, cuci steam trap, periksa packing kran', '3 bln (B): Periksa wearing plate'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti minyak pelumas gear box dan periksa baut kopling', '2 tahun: Ganti bearing-bearing dan servis electromotor'] },
    ],
  },
  {
    id: 'steam_turbine',
    name: 'Turbin Uap (Steam Turbo Generator)',
    station: 'Stasiun Pembangkit Tenaga (Power House)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'stb_oil', task: 'Ganti Minyak Pelumas Turbin', intervalHm: 3000, minHm: 2000, maxHm: 3000, type: 'lubrication', costType: 'Eksploitasi', source: 'Tekpol Hal. 31 & 51' },
      { id: 'stb_top_oh', task: 'Top Overhaul Mesin Pembangkit Tenaga Uap', intervalHm: 5000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'stb_gen_bearing', task: 'Penggantian Bearing Generator', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 89' },
      { id: 'stb_gen_oh', task: 'General Overhaul Turbin Uap (Main/Plain Bearing, Carbon Ring, Labyrinth, Packing, Oil Seal, Governor)', intervalHm: 10000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 62-65 & 89' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas dan tekanan minyak ruang bearing', 'Periksa baut pengikat, air pendingin, dan saringan uap'] },
      { frequency: '2 Mingguan', tasks: ['Coba dan stel over speed trip'] },
      { frequency: '4 Bulanan', tasks: ['Ganti minyak pelumas (sekitar 2.000 jam)'] },
      { frequency: 'Triwulan / Semester', tasks: ['3 bln (B): Coba/stel over speed trip, periksa alignment, bersihkan kerangka, bersihkan bearing steam trapping'] },
      { frequency: 'Tahunan', tasks: ['Pembersihan steam strainer', 'Penukaran minyak governor', 'Pembukaan casing bagian atas turbin'] },
    ],
  },
  {
    id: 'diesel_genset',
    name: 'Diesel Generating Set (Genset)',
    station: 'Stasiun Pembangkit Tenaga (Power House)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'dg_oli', task: 'Ganti Oli Mesin Genset', intervalHm: 250, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84' },
      { id: 'dg_oil_filter', task: 'Ganti Oil Filter', intervalHm: 500, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84' },
      { id: 'dg_fuel_filter', task: 'Ganti Fuel Filter', intervalHm: 500, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84' },
      { id: 'dg_1000_check', task: 'Inspeksi 1.000 HM (Injector >= 220 kg/cm2, katup pengaman cylinder)', intervalHm: 1000, type: 'inspection', costType: 'Eksploitasi', source: 'Tekpol Hal. 41' },
      { id: 'dg_2000_check', task: 'Servis 2.000 HM (Stel Injection, Minyak Governor, Cuci Radiator, Bersihkan Turbo & Tangki)', intervalHm: 2000, type: 'inspection', costType: 'Eksploitasi', source: 'Tekpol Hal. 32 & 41' },
      { id: 'dg_top_oh', task: 'Top Overhaul Mesin Diesel Genset (Piston, Ring, Liner, Valve, Gasket, Injector)', intervalHm: 5000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84, 87, 90' },
      { id: 'dg_gen_bearing', task: 'Penggantian Bearing Generator', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 89' },
      { id: 'dg_gen_oh', task: 'General Overhaul Mesin Diesel Genset (Main/Conrod Bearing, Liner, Piston, Turbo Kit, Water Pump, Kalibrasi Injection)', intervalHm: 10000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 66-68, 84, 86, 89' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas, saringan minyak, dan air pendingin', 'Spui tangki bahan bakar', 'Periksa kebocoran pipa dan suhu bantalan'] },
      { frequency: 'Mingguan', tasks: ['Periksa baut pengikat', 'Stel V-Belt', 'Periksa dinamo charge dan strainer'] },
      { frequency: 'Setiap 250 Jam', tasks: ['Penukaran minyak pelumas', 'Penggantian oil filter & fuel filter (500 HM)', 'Ganti saringan air'] },
      { frequency: 'Tahunan (2.000 Jam)', tasks: ['Stel injection', 'Ganti minyak governor', 'Cuci radiator dan check pulley pompa air'] },
    ],
  },
  {
    id: 'sludge_separator',
    name: 'Sludge Separator / Centrifuge',
    station: 'Stasiun Klarifikasi (Pemurnian Minyak)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'ss_nozzle', task: 'Penggantian Nozzle', intervalHm: 750, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ss_seal_ring', task: 'Penggantian Seal Ring', intervalHm: 750, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ss_dist_insert', task: 'Penggantian Distributor Insert', intervalHm: 1000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ss_dist_tube', task: 'Penggantian Distributor Tube', intervalHm: 1000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ss_bushing', task: 'Penggantian Bushing', intervalHm: 1200, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ss_friction', task: 'Penggantian Friction Pad', intervalHm: 1200, type: 'replacement', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'ss_oil', task: 'Ganti Minyak Pelumas', intervalHm: 1500, type: 'lubrication', costType: 'Eksploitasi', source: 'Tekpol Hal. 31 & 51' },
      { id: 'ss_bowl_disc', task: 'Penggantian Bowl Disc (17 buah/siklus)', intervalHm: 2000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ss_level_tube', task: 'Penggantian Level Tube', intervalHm: 2400, type: 'replacement', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'ss_bearing', task: 'Penggantian Bearing Sludge Separator', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ss_top_oh', task: 'Top Overhaul Sludge Separator (termasuk Erosion Guard)', intervalHm: 5000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90 & Tekpol Hal. 51' },
      { id: 'ss_gen_oh', task: 'General Overhaul Sludge Separator (Paring Disc, Worm, Bowl Spindle, Bearings, Seals)', intervalHm: 10000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 71-76 & 89' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas', 'Periksa nozzle, bushing, distributor, dan bowl disc'] },
      { frequency: 'Bulanan / Triwulan', tasks: ['1 bln (A): Periksa coupling clutch dan lumasi bowl body dengan molybdenum disulfide', '3 bln (B): Tukar minyak setiap 1.500 jam jalan'] },
    ],
  },
  {
    id: 'oil_purifier',
    name: 'Oil Purifier',
    station: 'Stasiun Klarifikasi (Pemurnian Minyak)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'op_oil', task: 'Ganti Minyak Pelumas Oil Purifier', intervalHm: 3000, minHm: 1500, maxHm: 3000, type: 'lubrication', costType: 'Eksploitasi', source: 'Tekpol Hal. 31 & 51' },
      { id: 'op_top_oh', task: 'Top Overhaul Oil Purifier', intervalHm: 5000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'op_gen_oh', task: 'General Overhaul Oil Purifier (Bowl Spindle, Bearing, Friction Block, O-Ring & Seal Kit)', intervalHm: 10000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 77-80 & 89' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas, RPM, dan kebocoran', 'Bersihkan bagian luar dan bowl bila bergetar'] },
      { frequency: 'Bulanan / Triwulan', tasks: ['1 bln (A): Periksa coupling clutch dan lumasi bowl body', '3 bln (B): Tukar minyak setiap 1.500 jam jalan'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Overhaul tahunan', '2 tahun: Servis electromotor'] },
    ],
  },
  {
    id: 'decanter',
    name: 'Decanter',
    station: 'Stasiun Klarifikasi (Pemurnian Minyak)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'dec_grease', task: 'Pemakaian / Pelumasan Grease Decanter', intervalHm: 20, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'dec_gb_bearing', task: 'Bearing Gearbox & Seal Gear Box', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'dec_top_oh', task: 'Top Overhaul Decanter', intervalHm: 5000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'dec_gb_oil', task: 'Ganti Oli Gear Box', intervalHm: 5000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'dec_gen_oh', task: 'General Overhaul Decanter', intervalHm: 10000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 89' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa beban dan temperatur bearing box', 'Bersihkan solid dan bagian luar'] },
      { frequency: 'Mingguan', tasks: ['Periksa alat pengaman, getaran, dan baut pengikat'] },
      { frequency: 'Bulanan / Triwulan', tasks: ['1 bln (A): Periksa pelumas, V-Belt, dan clutch', '3 bln (B): Ganti minyak pelumas gear box'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti pelumas', '2 tahun: Ganti bearing-bearing dan servis electromotor'] },
    ],
  },
  {
    id: 'ripple_mill',
    name: 'Ripple Mill',
    station: 'Stasiun Pengolahan Biji (Kernel)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'rm_rotor_bar', task: 'Penggantian Rotor Bar', intervalHm: 750, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'rm_plate', task: 'Rebuild Kembali Ripple Plate', intervalHm: 1000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'rm_belt', task: 'Penggantian Van Belt (V-Belt)', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'rm_unit', task: 'Penggantian Unit Ripple Mill', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'Tekpol Hal. 52' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Setel variable speed menurut kondisi cracking efficiency'] },
      { frequency: 'Mingguan', tasks: ['Periksa baut-baut pengikat dan getaran mesin'] },
      { frequency: 'Bulanan / Semester', tasks: ['1 bln (A): Bersihkan bagian dalam', '3 bln (B): Periksa keausan rotor/stator', '6 bln (C): Tambah grease bearing'] },
    ],
  },
  {
    id: 'nut_cracker',
    name: 'Nut Cracker',
    station: 'Stasiun Pengolahan Biji (Kernel)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'nc_speed_liner', task: 'Penggantian Speed Liner', intervalHm: 500, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'nc_rotor_body', task: 'Penggantian Rotor Body', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'nc_bearing_ring', task: 'Penggantian Bearing Ring', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
    ],
    periodicTasks: [
      { frequency: 'Harian / Mingguan', tasks: ['Periksa getaran, baut pengikat, dan kondisi cracking'] },
      { frequency: 'Bulanan / Triwulan', tasks: ['Bersihkan bagian dalam dan periksa keausan rotor/liner'] },
    ],
  },
  {
    id: 'sterilizer',
    name: 'Ketel Rebusan (Sterilizer)',
    station: 'Stasiun Perebusan (Sterilizer)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'st_bearing_door', task: 'Penggantian Bearing Pintu Rebusan', intervalHm: 4000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'st_hyd_oil', task: 'Ganti Minyak Pelumas Hydraulic (Vertical Sterilizer)', intervalHm: 6000, minHm: 5000, maxHm: 6000, type: 'lubrication', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'st_slyte', task: 'Penggantian Slyte Plate & Parit Packing', intervalHm: 20000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'st_steam_pipe', task: 'Penggantian Instalasi Pemipaan Steam (keausan > 40%)', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 92' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Tarik tandan & brondolan jatuh setiap rebusan dibuka', 'Bersihkan & lumasi packing pintu', 'Periksa kebocoran slyte plate'] },
      { frequency: 'Mingguan', tasks: ['Cuci bagian dalam dan lumasi minyak bekas', 'Periksa sambungan rel & las badan rebusan', 'Lumasi bearing pintu dan periksa keran-keran'] },
      { frequency: 'Bulanan', tasks: ['1 bln (A): Kencangkan baut dan packing kran uap'] },
      { frequency: '4 Tahunan', tasks: ['Pemeriksaan berkala bejana bertekanan oleh IPNKK (ketebalan pintu & body rebusan < 60% direkomendasikan ganti)'] },
    ],
  },
  {
    id: 'boiler',
    name: 'Ketel Uap (Boiler)',
    station: 'Stasiun Ketel Uap (Boiler)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'blr_fan_bearing', task: 'Penggantian Bearing Fan Boiler (IDF / FDF / SDF)', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'blr_indicator', task: 'Kalibrasi Measuring Instrument / Indicator (Thermometer, Manometer, Flowmeter)', intervalHm: 10000, type: 'inspection', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'blr_idf', task: 'Penggantian Induced Draft Fan (IDF)', intervalHm: 20000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
      { id: 'blr_fdf_sdf', task: 'Penggantian Forced Draft Fan (FDF / SDF)', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
      { id: 'blr_steam_pipe', task: 'Penggantian Pemipaan Steam (keausan > 40%)', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 92' },
    ],
    periodicTasks: [
      { frequency: 'Harian (Tiap 8 Jam)', tasks: ['Periksa minyak pelumas bearing', 'Pembersihan gelas duga, peniupan abu, dan contoh air umpan/boiler', 'Lumasi engsel tiap 24 jam'] },
      { frequency: 'Mingguan', tasks: ['Bersihkan semua bagian boiler, rooster, pipa air, drum, dan fan-fan', 'Ketatkan baut-baut flends'] },
      { frequency: 'Semester (6 Bulan)', tasks: ['Cuci ketel dan bersihkan drum serta pipa-pipa bagian luar/dalam'] },
      { frequency: '2 Tahunan', tasks: ['Pemeriksaan berkala ketel uap dan uji padat bersama IPNKK / Depnaker'] },
    ],
  },
  {
    id: 'boiler_blower',
    name: 'Blower Ketel (IDF / FDF / SDF)',
    station: 'Stasiun Ketel Uap (Boiler)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'bb_bearing', task: 'Penggantian Bearing Blower Ketel (IDF, FDF, SDF)', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'bb_vbelt', task: 'Penggantian Van Belt', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'bb_idf', task: 'Penggantian Unit Induced Draft Fan (IDF)', intervalHm: 20000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
      { id: 'bb_fdf_sdf', task: 'Penggantian Unit FDF / SDF', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa pelumas bearing fan dan getaran'] },
      { frequency: 'Mingguan', tasks: ['Bersihkan fan-fan dan periksa kelurusan V-Belt'] },
    ],
  },
  {
    id: 'blower_biji',
    name: 'Blower Pabrik Biji (Depericarper / LTDS / Destoner / Kernel Dryer)',
    station: 'Stasiun Pengolahan Biji (Kernel)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'bkb_bearing', task: 'Penggantian Bearing Plummer Block & Motor Blower', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91 & Tekpol Hal. 29' },
      { id: 'bkb_vbelt', task: 'Penggantian Van Belt', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'bkb_unit', task: 'Penggantian Blower Pabrik Biji', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Setel kekuatan isap blower', 'Lumasi chain sprocket air lock'] },
      { frequency: 'Mingguan', tasks: ['Periksa karet air lock, baut plummer block, dan stel V-Belt'] },
      { frequency: 'Bulanan / Triwulan', tasks: ['1 bln (A): Periksa grease plummer block', '3 bln (B): Bersihkan kipas blower'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti minyak pelumas gearbox/airlock dan bearing plummer block'] },
    ],
  },
  {
    id: 'hoisting_crane',
    name: 'Hoisting Crane',
    station: 'Stasiun Perebusan (Sterilizer)',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'hc_brake', task: 'Penggantian Brake Lining', intervalHm: 1200, type: 'replacement', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'hc_gear', task: 'Servis Main/Creep Hoist Reduction Gear & Travel Drive', intervalHm: 1500, type: 'overhaul', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'hc_link', task: 'Penggantian Link Crane', intervalHm: 2400, type: 'replacement', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'hc_top_oh', task: 'Top Overhaul Hoisting Crane', intervalHm: 5000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 90' },
      { id: 'hc_gen_oh', task: 'General Overhaul Hoisting Crane (Planetary Gear, Motor Brake, Rope Drum, Bearing)', intervalHm: 10000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 69-70 & 90' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa & lumasi wire rope (stall draad cable)', 'Periksa minyak pelumas gear box dan tambah grease roda crane'] },
      { frequency: 'Mingguan / 2 Mingguan', tasks: ['Periksa keausan roda & beam', 'Kencangkan baut pengikat dan periksa contactor tiap 2 minggu'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti minyak pelumas gear box', '2 tahun: Ganti bearing-bearing dan servis electromotor'] },
    ],
  },
  {
    id: 'hydrocyclone_precleaner',
    name: 'Hydrocyclone / Pre Cleaner / Sand Cyclone',
    station: 'Stasiun Biji & Klarifikasi',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'hc_gb_bearing', task: 'Bearing Gearbox & Seal Gear Box', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'hc_gb_oil', task: 'Ganti Oli Gear Box', intervalHm: 5000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'hc_ceramic', task: 'Penggantian Ceramic Cone', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'hc_gearmotor', task: 'Penggantian Gear Motor / Instalasi Pompa', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Spui endapan dan periksa kebocoran pipa/body'] },
      { frequency: 'Mingguan', tasks: ['Periksa keran, sambungan pipa, dan pompa'] },
      { frequency: 'Tahunan', tasks: ['2 tahun: Ganti bearing-bearing dan servis electromotor'] },
    ],
  },
  {
    id: 'empty_bunch_press',
    name: 'Empty Bunch Press (Pendukung Instalasi PKS)',
    station: 'Stasiun Penebahan / Empty Bunch',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'ebp_gb_bearing', task: 'Bearing Gearbox & Seal Gear Box', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91 (Pendukung PKS)' },
      { id: 'ebp_bearing', task: 'Penggantian Bearing Instalasi / Motor', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ebp_gb_oil', task: 'Ganti Oli Gear Box', intervalHm: 5000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'ebp_vbelt', task: 'Penggantian Van Belt', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'ebp_hyd_oil', task: 'Ganti Oli Hydraulic Pump', intervalHm: 10000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'ebp_gearmotor', task: 'Penggantian Gear Motor / Pompa Hydraulic', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91-92' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas gear box dan hydraulic', 'Periksa kebocoran dan baut pengikat'] },
      { frequency: 'Mingguan', tasks: ['Stel V-Belt dan periksa keausan press screw'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti oli gear box', '2 tahun: Ganti bearing dan servis electromotor'] },
    ],
  },
  {
    id: 'vibro_screen',
    name: 'Vibro Sludge Separator / Vibrating Screen',
    station: 'Stasiun Klarifikasi / Kernel',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'vs_recond', task: 'Rekondisi Screen Wire Mesh', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'vs_mesh', task: 'Penggantian Screen Wire Mesh', intervalHm: 6000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'vs_unit', task: 'Penggantian Vibro Single/Double Deck', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa kawat saringan, pancaran air, dan getaran'] },
      { frequency: 'Mingguan', tasks: ['Stel V-Belt dan kencangkan baut pengikat'] },
      { frequency: 'Bulanan / Semester', tasks: ['1 bln (A): Periksa grease plummer block', '6 bln (C): Ganti bearing jika aus'] },
    ],
  },
  {
    id: 'brush_strainer',
    name: 'Self Cleaning Strainer / Brush Strainer',
    station: 'Stasiun Klarifikasi',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'bs_brush', task: 'Penggantian Brush', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'bs_strainer', task: 'Penggantian Strainer', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'bs_unit', task: 'Penggantian Unit Brush Strainer', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Spui setiap 4 jam, buka dan bersihkan brush strainer'] },
      { frequency: 'Mingguan', tasks: ['Periksa keran-keran dan penyetelan strainer'] },
    ],
  },
  {
    id: 'conveyor_elevator',
    name: 'Conveyor, Elevator, Thresher & Feeder',
    station: 'Instalasi Transportasi Material PKS',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'ce_gb_bearing', task: 'Bearing Gearbox & Seal Gear Box', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ce_bearing', task: 'Penggantian Bearing Conveyor / Elevator / EBC / CBC', intervalHm: 4000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'ce_gb_oil', task: 'Ganti Oli Gear Box', intervalHm: 5000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'ce_chain', task: 'Penggantian Rantai & Sproket Instalasi Pabrik (EBC, Fruit Elevator)', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'ce_coupling', task: 'Penggantian Coupling Thresher / Conveyor', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'ce_conveyor', task: 'Penggantian Conveyor / Rantai Penggerak Gear Motor', intervalHm: 20000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 92' },
      { id: 'ce_body', task: 'Penggantian Body Conveyor / Gear Motor', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 92' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Putar grease cup tiap 4 jam', 'Periksa oli gear box dan lumasi chain sprocket', 'Periksa baut bucket/scraper'] },
      { frequency: 'Mingguan', tasks: ['Periksa screw conveyor, baut metalan gantung, rail elevator, dan ketegangan rantai'] },
      { frequency: 'Bulanan / Triwulan', tasks: ['1 bln (A): Periksa keausan slyte plate, chain 4" pitch, dan sprocket', '3 bln (B): Periksa keausan daun screw & balancing drum'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti oli gear box', '2 tahun: Ganti bearing dan servis electromotor'] },
    ],
  },
  {
    id: 'pump',
    name: 'Instalasi Pompa & Pompa Hydraulic',
    station: 'Pendukung Instalasi PKS',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'pmp_bearing', task: 'Penggantian Bearing Pompa', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'pmp_seal', task: 'Penggantian Seal Pompa', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'pmp_vbelt', task: 'Penggantian Van Belt', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'pmp_hyd_oil', task: 'Ganti Oli Hydraulic Pump (untuk unit hidrolik)', intervalHm: 10000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'pmp_impeller', task: 'Penggantian Impeller Pompa', intervalHm: 15000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'pmp_unit', task: 'Penggantian Unit Instalasi Pompa / Pompa Hydraulic', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91-92' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas dan kebocoran pada seal/pipa'] },
      { frequency: 'Mingguan', tasks: ['Periksa kran-kran, pipa, dan stel V-Belt'] },
      { frequency: 'Bulanan / Triwulan', tasks: ['1 bln (A): Buka pompa dan periksa bagian dalam', '3 bln (B): Lumasi bearing pompa'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti bearing pompa', '2 tahun: Servis electromotor'] },
    ],
  },
  {
    id: 'gearbox',
    name: 'Gearbox / Gearmotor / Speed Reducer',
    station: 'Pendukung Instalasi PKS',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'gb_cyclo_oil', task: 'Ganti Pelumas Cyclo Drive (jika tipe Cyclo)', intervalHm: 2500, type: 'lubrication', costType: 'Eksploitasi', source: 'Tekpol Hal. 52' },
      { id: 'gb_bearing_seal', task: 'Penggantian Bearing Gearbox & Seal Gear Box', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'gb_oil', task: 'Penggantian Oli Gear Box', intervalHm: 5000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'gb_chain', task: 'Rantai Penggerak Gear Motor', intervalHm: 20000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'gb_unit', task: 'Penggantian Unit Gear Motor / Gear Box', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa level & kondisi minyak pelumas gear box'] },
      { frequency: 'Tahunan', tasks: ['1 tahun: Ganti oli pelumas gear box dan periksa seal/bearing'] },
    ],
  },
  {
    id: 'electric_motor',
    name: 'Electric Motor (Electromotor / Elmot)',
    station: 'Pendukung Instalasi Listrik & Penggerak',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'em_bearing', task: 'Penggantian Bearing Motor', intervalHm: 5000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'em_fan', task: 'Penggantian Kipas Electric Motor', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'em_unit', task: 'Penggantian / Rewinding Total Electric Motor', intervalHm: 30000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 91' },
    ],
    periodicTasks: [
      { frequency: '2 Bulanan', tasks: ['Bersihkan debu bagian dalam dengan air compressor kering (tanpa bongkar)', 'Periksa dan bersihkan contactor serta kencangkan baut listrik'] },
      { frequency: '6 Bulanan', tasks: ['Bongkar motor, periksa & lapisi isolasi (sirlak), ganti pelumas bearing', 'Cek keseimbangan arus 3 phase & panas ampere'] },
    ],
  },
  {
    id: 'electrical_panel',
    name: 'Panel Kendali & Instrumen Listrik',
    station: 'Instalasi Listrik & Kontrol PKS',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'ep_indicator', task: 'Kalibrasi Indicator (Thermometer, Manometer, Flowmeter, KWH Meter)', intervalHm: 10000, type: 'inspection', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'ep_sparepart', task: 'Penggantian Spare Part Instalasi Listrik (Contactor, Fuse, Relay)', intervalHm: 12000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
      { id: 'ep_cable', task: 'Penggantian Kabel Instalasi Listrik Panel (di atas tanah)', intervalHm: 40000, type: 'replacement', costType: 'Investasi', isMajorAssetLife: true, source: 'RKAP 2027 Hal. 92' },
    ],
    periodicTasks: [
      { frequency: 'Mingguan', tasks: ['Kontrol fuse/sekering box sesuai kapasitas thermal overload relay'] },
      { frequency: '1-2 Mingguan', tasks: ['Bersihkan panel kendali dan panel pembagi', 'Periksa sakelar, terminal kabel, baut pengikat, dan kontak penghubung'] },
    ],
  },
  {
    id: 'loading_ramp',
    name: 'Loading Ramp, Capstan & Lori Rebusan',
    station: 'Stasiun Penerimaan & Perebusan',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'lr_bearing', task: 'Penggantian Bearing Transfer Carriage / Pintu', intervalHm: 4000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 91' },
      { id: 'lr_lori', task: 'Reparasi Onderstel Lori Buah', intervalHm: 5000, type: 'overhaul', costType: 'Eksploitasi', source: 'Tekpol Hal. 50' },
      { id: 'lr_hyd_oil', task: 'Ganti Minyak Pelumas Hydraulic Loading Ramp', intervalHm: 6000, minHm: 5000, maxHm: 6000, type: 'lubrication', costType: 'Eksploitasi', source: 'Tekpol Hal. 51' },
      { id: 'lr_coupling', task: 'Penggantian Coupling Capstan', intervalHm: 10000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 92' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa minyak pelumas hydraulic loading ramp dan gear box capstan'] },
      { frequency: 'Mingguan', tasks: ['Bersihkan kisi/rooster loading ramp dan periksa roda pintu/engsel'] },
      { frequency: 'Tahunan', tasks: ['Remajakan 20% dan rehabilitasi 10% jumlah kebutuhan lori rebusan (RKAP 2027 Hal. 89)'] },
    ],
  },
  {
    id: 'heavy_equipment',
    name: 'Alat Berat (Loader / Excavator / Grader / Compactor)',
    station: 'Unit Operasional & Alat Berat',
    facilityType: 'PKS',
    sources: [NORM_SOURCES.RKAP_2027],
    hourNorms: [
      { id: 'he_oli', task: 'Ganti Oli Mesin & Oil Filter', intervalHm: 250, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84' },
      { id: 'he_fuel_tr', task: 'Ganti Fuel Filter & Oli Transmisi', intervalHm: 500, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84' },
      { id: 'he_hyd', task: 'Ganti Oli Hydraulic, Filter Hydraulic & Air Cleaner Element', intervalHm: 1000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84' },
      { id: 'he_uc', task: 'General Under Carriage', intervalHm: 2500, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84' },
      { id: 'he_top_oh', task: 'Top Overhaul Alat Berat / Wheel Loader / Skid Loader', intervalHm: 5000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 84 & 90' },
      { id: 'he_gen_oh', task: 'General Overhaul Alat Berat / Wheel Loader / Skid Loader', intervalHm: 10000, type: 'overhaul', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 81, 84 & 90' },
    ],
    periodicTasks: [
      { frequency: 'Harian', tasks: ['Periksa oli engine, transmisi, hydraulic, air pendingin, dan track/ban'] },
    ],
  },
  {
    id: 'rubber_mill',
    name: 'Mesin Pabrik Karet (PKR: RSS / SIR 20)',
    station: 'Pabrik Karet (PKR)',
    facilityType: 'PKR',
    sources: [NORM_SOURCES.RKAP_2027, NORM_SOURCES.TEKPOL],
    hourNorms: [
      { id: 'pkr_grease', task: 'Pemakaian Grease Mesin PKR', intervalHm: 100, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 94' },
      { id: 'pkr_knife_pb', task: 'Penggantian Cutting Knife Pre Breaker & Regrooving Roll', intervalHm: 3000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 93' },
      { id: 'pkr_bearing_mangel', task: 'Penggantian Bearing Roll Mangel / Lump Breaker / Pre Breaker / Hammer Mill', intervalHm: 4000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 94' },
      { id: 'pkr_gb_oil', task: 'Pemakaian Oli Gear Box & Bearing Conveyor PKR', intervalHm: 5000, type: 'lubrication', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 93-94' },
      { id: 'pkr_die_plate', task: 'Penggantian Die Plate Pre Breaker & Nozzle Dryer', intervalHm: 6000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 93' },
      { id: 'pkr_hm_shaft', task: 'Penggantian As Hammer Mill & Bearing Fan Dryer', intervalHm: 9000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 93' },
      { id: 'pkr_roll_mangel', task: 'Penggantian Roll Mangel / Roll Sheeter', intervalHm: 15000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 93' },
      { id: 'pkr_press_bale', task: 'Penggantian Hydraulic Pump & Unloading Valve Press Bale', intervalHm: 18000, type: 'replacement', costType: 'Eksploitasi', source: 'RKAP 2027 Hal. 94' },
    ],
    periodicTasks: [
      { frequency: 'Harian / Mingguan', tasks: ['Periksa oli gear box, ketegangan V-Belt, dan ketajaman pisau/gap creper'] },
      { frequency: 'Tahunan', tasks: ['Ganti oli gear box (5.000 HM), cek spoel electromotor, dan regrooving roll'] },
    ],
  },
];

const CATEGORY_MAP = new Map(MAINTENANCE_NORM_CATEGORIES.map((c) => [c.id, c]));

/**
 * Matches an equipment description (and optional parent `induk` description)
 * to the most specific maintenance norm category.
 * Sub-assemblies (electromotor, gearbox, pump, panel, blower fan) are matched
 * specifically first so recommendations fit the actual component.
 */
export function matchEquipmentToNorms(description, induk = '') {
  const desc = String(description || '').toUpperCase().trim();
  const ind = String(induk || '').toUpperCase().trim();
  const combined = `${desc} ${ind}`.trim();

  if (!desc && !ind) {
    return { category: null, subRole: null, matchType: 'unmatched', reason: 'Deskripsi equipment kosong' };
  }

  // 1. Sub-assembly prefixes (exact component role)
  if (/^(ELECTROMOTOR|ELMOT)\b/.test(desc)) {
    const parentCat = matchParentMachine(ind || desc);
    return {
      category: CATEGORY_MAP.get('electric_motor'),
      parentCategory: parentCat,
      subRole: 'Electric Motor',
      matchType: 'exact',
      reason: `Sub-unit Electric Motor${parentCat ? ` (${parentCat.name})` : ''}`,
    };
  }

  if (/^(GEARBOX|GEARMOTOR)\b/.test(desc)) {
    const parentCat = matchParentMachine(ind || desc);
    const cat = CATEGORY_MAP.get('gearbox');
    // Screw Press Gearbox has 40.000 HM lifespan in RKAP 2027
    if (desc.includes('SCREW PRESS') || ind.includes('SCREW PRESS')) {
      const customized = {
        ...cat,
        hourNorms: cat.hourNorms.map((n) =>
          n.id === 'gb_unit'
            ? { ...n, task: 'Penggantian Gear Box Screw Press', intervalHm: 40000, source: 'RKAP 2027 Hal. 90' }
            : n
        ),
      };
      return {
        category: customized,
        parentCategory: parentCat,
        subRole: 'Gearbox Screw Press',
        matchType: 'exact',
        reason: 'Gearbox Screw Press (RKAP 2027: 40.000 HM)',
      };
    }
    return {
      category: cat,
      parentCategory: parentCat,
      subRole: 'Gearbox / Gearmotor',
      matchType: 'exact',
      reason: `Sub-unit Gearbox${parentCat ? ` (${parentCat.name})` : ''}`,
    };
  }

  if (/^(PANEL|CONTROLLERS|MEASURING INSTRUMENT)\b/.test(desc)) {
    const parentCat = matchParentMachine(ind || desc);
    return {
      category: CATEGORY_MAP.get('electrical_panel'),
      parentCategory: parentCat,
      subRole: desc.includes('MEASURING') || desc.includes('CONTROLLERS') ? 'Instrumen Kontrol' : 'Panel Listrik',
      matchType: 'exact',
      reason: `Panel & Instrumen Kontrol${parentCat ? ` (${parentCat.name})` : ''}`,
    };
  }

  if (/^(INDUCED DRAFT FAN|PRIMARY FORCED DRAFT FAN|SECONDARY FORCED DRAFT FAN|FAN ASSY)/.test(desc)) {
    return {
      category: CATEGORY_MAP.get('boiler_blower'),
      parentCategory: CATEGORY_MAP.get('boiler'),
      subRole: desc.includes('INDUCED') || desc.includes('IDF') ? 'IDF Boiler' : 'FDF/SDF Boiler',
      matchType: 'exact',
      reason: 'Blower Ketel (IDF/FDF/SDF)',
    };
  }

  if (/^(PUMP|PUMP ASSY|PUMP ASSEMBLY)\b/.test(desc)) {
    const parentCat = matchParentMachine(ind || desc);
    return {
      category: CATEGORY_MAP.get('pump'),
      parentCategory: parentCat,
      subRole: desc.includes('HYD') ? 'Pompa Hydraulic' : 'Pompa Instalasi',
      matchType: 'exact',
      reason: `Unit Pompa${parentCat ? ` (${parentCat.name})` : ''}`,
    };
  }

  // 2. Parent & machine-level matches
  const directCat = matchParentMachine(desc) || matchParentMachine(combined);
  if (directCat) {
    const isAccessory = /^(ACCESSORIES|ACC|STRUCTURE|PIPE|CHIMNEY|MAGNET|BODY|HYD SYS)\b/.test(desc);
    return {
      category: directCat,
      parentCategory: directCat,
      subRole: isAccessory ? 'Komponen / Struktur Mesin' : 'Unit Induk',
      matchType: isAccessory ? 'parent_context' : 'exact',
      reason: isAccessory ? `Komponen dari ${directCat.name}` : `Mesin ${directCat.name}`,
    };
  }

  return { category: null, subRole: null, matchType: 'unmatched', reason: 'Belum ada pemetaan norma otomatis' };
}

function matchParentMachine(text) {
  if (!text) return null;
  if (text.includes('EMPTY BUNCH PRESS')) return CATEGORY_MAP.get('empty_bunch_press');
  if (text.includes('SCREW PRESS')) return CATEGORY_MAP.get('screw_press');
  if (text.includes('DIGESTER')) return CATEGORY_MAP.get('digester');
  if (text.includes('STEAM TURB') || text.includes('STM TURBO') || text.includes('TURBIN UAP')) return CATEGORY_MAP.get('steam_turbine');
  if (text.includes('DIESEL GEN') || text.includes('DIESEL ENGINE') || text.includes('GENSET')) return CATEGORY_MAP.get('diesel_genset');
  if (text.includes('SLUDGE SEPARATOR') || text.includes('CENTRIFUGE')) return CATEGORY_MAP.get('sludge_separator');
  if (text.includes('OIL PURIFIER') || text.includes('PURIFIER')) return CATEGORY_MAP.get('oil_purifier');
  if (text.includes('DECANTER')) return CATEGORY_MAP.get('decanter');
  if (text.includes('RIPPLE MILL')) return CATEGORY_MAP.get('ripple_mill');
  if (text.includes('NUT CRACKER')) return CATEGORY_MAP.get('nut_cracker');
  if (text.includes('STERILIZER') || text.includes('REBUSAN') || text.includes('VERT STR')) return CATEGORY_MAP.get('sterilizer');
  if (text.includes('BOILER') || text.includes('EQBLR') || /\bBLR\b/.test(text) || text.includes('KETEL UAP')) return CATEGORY_MAP.get('boiler');
  if (text.includes('HOISTING CRANE') || text.includes('CRANE')) return CATEGORY_MAP.get('hoisting_crane');
  if (text.includes('HYDROCYCLONE') || text.includes('HIDROCYCLONE') || text.includes('CYCLONE AND DRUM') || text.includes('PRE CLEANER') || text.includes('SAND CYCLONE')) return CATEGORY_MAP.get('hydrocyclone_precleaner');
  if (text.includes('VIBRO') || text.includes('VIBRATING')) return CATEGORY_MAP.get('vibro_screen');
  if (text.includes('STRAINER')) return CATEGORY_MAP.get('brush_strainer');
  if (text.includes('DEPERICARPER') || text.includes('LTDS') || text.includes('DESTONER') || text.includes('CLAYBATH') || text.includes('KERNEL DRYER') || text.includes('NUT SILO')) return CATEGORY_MAP.get('blower_biji');
  if (text.includes('CONVEYOR') || text.includes('ELEVATOR') || text.includes('THRESHER') || text.includes('TRESHER') || text.includes('FEEDER')) return CATEGORY_MAP.get('conveyor_elevator');
  if (text.includes('LOADING RAMP') || text.includes('TRANSFER CARRIAGE') || text.includes('CAPSTAN') || text.includes('LORI')) return CATEGORY_MAP.get('loading_ramp');
  if (text.includes('WHEEL LOADER') || text.includes('SKID LOADER') || text.includes('EXCAVATOR') || text.includes('GRADER') || text.includes('COMPACTOR')) return CATEGORY_MAP.get('heavy_equipment');
  if (text.includes('PRE BREAKER') || text.includes('HAMMER MILL') || text.includes('SLAB CUTTER') || text.includes('LUMP BREAKER') || text.includes('CREPER') || text.includes('MANGEL') || text.includes('PRESS BALE')) return CATEGORY_MAP.get('rubber_mill');
  if (text.includes('PUMP')) return CATEGORY_MAP.get('pump');
  if (text.includes('GEARBOX') || text.includes('GEARMOTOR')) return CATEGORY_MAP.get('gearbox');
  if (text.includes('ELECTROMOTOR') || text.includes('ELMOT')) return CATEGORY_MAP.get('electric_motor');
  return null;
}

/**
 * Evaluates cumulative running hours against all applicable hour-based norms for an equipment.
 * Status definitions:
 * - 'overdue' (Jatuh Tempo): Major asset lifespan reached/exceeded (totalHm >= intervalHm)
 *   OR cumulative HM just crossed a periodic milestone within the due window (hoursInCycle <= dueWindow).
 * - 'approaching' (Mendekati): Within approachingWindow before the next milestone.
 * - 'normal' (Normal): Actively running within normal cycle range.
 */
export function evaluateEquipmentNorms(totalHm, description, induk = '') {
  const hm = Number(totalHm) || 0;
  const match = matchEquipmentToNorms(description, induk);

  if (!match.category) {
    return {
      ...match,
      status: 'unmatched',
      statusLabel: 'Perlu Mapping',
      evaluatedNorms: [],
      primaryActions: [],
      urgentCount: 0,
      approachingCount: 0,
    };
  }

  const evaluatedNorms = match.category.hourNorms.map((norm) => {
    const interval = norm.intervalHm;
    const cyclesPassed = interval > 0 ? Math.floor(hm / interval) : 0;
    const lastMilestoneHm = cyclesPassed * interval;
    const nextMilestoneHm = (cyclesPassed + 1) * interval;
    const hoursInCycle = hm - lastMilestoneHm;
    const remainingHm = Math.max(0, nextMilestoneHm - hm);
    const progressPct = interval > 0 ? Math.min(100, Math.round((hoursInCycle / interval) * 100)) : 0;

    // Due window after crossing a milestone (up to 12% of interval, capped between 50 and 500 HM)
    const dueWindow = Math.min(500, Math.max(50, Math.round(interval * 0.12)));
    // Approaching window before reaching the next milestone (up to 15% of interval, capped between 100 and 750 HM)
    const approachWindow = Math.min(750, Math.max(100, Math.round(interval * 0.15)));

    let itemStatus = 'normal';
    if (norm.isMajorAssetLife && hm >= interval) {
      itemStatus = 'overdue';
    } else if (cyclesPassed >= 1 && hoursInCycle <= dueWindow) {
      itemStatus = 'overdue';
    } else if (remainingHm <= approachWindow) {
      itemStatus = 'approaching';
    }

    const rangeLabel = norm.minHm && norm.maxHm
      ? `${norm.minHm.toLocaleString('id-ID')}–${norm.maxHm.toLocaleString('id-ID')} HM`
      : `${interval.toLocaleString('id-ID')} HM`;

    return {
      ...norm,
      rangeLabel,
      cyclesPassed,
      lastMilestoneHm,
      nextMilestoneHm,
      hoursInCycle,
      remainingHm,
      progressPct,
      itemStatus,
    };
  });

  // Sort: overdue first (with major/overhaul priority), then approaching (smallest remainingHm), then normal (smallest intervalHm / remainingHm)
  const priorityOrder = { overdue: 0, approaching: 1, normal: 2 };
  const typeWeight = { overhaul: 0, replacement: 1, lubrication: 2, inspection: 3 };

  const sorted = [...evaluatedNorms].sort((a, b) => {
    const pDiff = priorityOrder[a.itemStatus] - priorityOrder[b.itemStatus];
    if (pDiff !== 0) return pDiff;
    if (a.itemStatus === 'approaching') return a.remainingHm - b.remainingHm;
    const tDiff = (typeWeight[a.type] ?? 9) - (typeWeight[b.type] ?? 9);
    if (tDiff !== 0) return tDiff;
    return a.remainingHm - b.remainingHm;
  });

  const urgentCount = sorted.filter((n) => n.itemStatus === 'overdue').length;
  const approachingCount = sorted.filter((n) => n.itemStatus === 'approaching').length;

  let status = 'normal';
  let statusLabel = 'Normal';
  if (urgentCount > 0) {
    status = 'overdue';
    statusLabel = 'Jatuh Tempo';
  } else if (approachingCount > 0) {
    status = 'approaching';
    statusLabel = 'Mendekati Norma';
  }

  return {
    ...match,
    status,
    statusLabel,
    evaluatedNorms: sorted,
    primaryActions: sorted.slice(0, 3),
    urgentCount,
    approachingCount,
  };
}
