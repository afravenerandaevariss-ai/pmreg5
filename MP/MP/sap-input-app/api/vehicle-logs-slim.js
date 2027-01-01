import { requireRole } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const supabase = await requireRole(req, res, ['USER', 'UNIT', 'ADMIN', 'DEV', 'TRIAL']);
    if (!supabase) return;

    const { data, error } = await supabase
      .from('hierarchy_data')
      .select('data')
      .eq('id', 9)
      .maybeSingle();

    if (error) throw error;
    
    const logs = data?.data || [];
    const targetMonth = req.query.month; 
    
    let filtered = logs;
    if (targetMonth) {
      const start = `${targetMonth}-01`;
      const end = `${targetMonth}-31`;
      filtered = logs.filter(l => l.date >= start && l.date <= end);
    }
    
    const slim = filtered.map(l => ({
      plant: l.plant,
      created_on: l.created_on,
      remarks: l.remarks,
      date: l.date
    }));

    return res.status(200).json({ data: slim });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
