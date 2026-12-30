import {
  HttpError, MANAGER_ROLES, MIN_PASSWORD, cleanNik, findUser, getServiceClient, hashPassword,
  publicUser, readBody, requireUser, roleOf, withErrors
} from './_lib/auth.js';

const COLUMNS = 'nik, name, role, plant, jabatan, unit_name';
const TEXT_FIELDS = ['name', 'plant', 'jabatan', 'unit_name'];

function readFields(actor, body) {
  const fields = {};
  for (const key of TEXT_FIELDS) {
    if (body[key] !== undefined) fields[key] = String(body[key] ?? '').trim().slice(0, 200);
  }
  if (body.role !== undefined) {
    const role = String(body.role).trim();
    if (!/^[A-Za-z]{2,20}$/.test(role)) throw new HttpError(400, 'Role tidak valid');
    if (role.toUpperCase() === 'DEV' && roleOf(actor) !== 'DEV') {
      throw new HttpError(403, 'Hanya role DEV yang dapat memberi role DEV.');
    }
    fields.role = role;
  }
  return fields;
}

async function readPassword(value) {
  const password = String(value);
  if (password.trim().length < MIN_PASSWORD) throw new HttpError(400, `Password minimal ${MIN_PASSWORD} karakter.`);
  return hashPassword(password);
}

async function findTarget(db, actor, nik) {
  const target = await findUser(db, cleanNik(nik));
  if (!target) throw new HttpError(404, 'User tidak ditemukan');
  if (roleOf(target) === 'DEV' && roleOf(actor) !== 'DEV') {
    throw new HttpError(403, 'Hanya role DEV yang dapat mengubah akun DEV.');
  }
  return target;
}

export default withErrors('users', ['GET', 'POST', 'PATCH', 'DELETE'], async (req, res) => {
  const db = getServiceClient();

  if (req.method === 'GET') {
    await requireUser(req, db);
    const { data, error } = await db.from('app_users').select(COLUMNS).order('role').order('plant').order('nik');
    if (error) throw new Error(error.message);
    return res.status(200).json({ data, error: null });
  }

  const actor = await requireUser(req, db, MANAGER_ROLES);

  if (req.method === 'POST') {
    const body = readBody(req);
    const nik = cleanNik(body.nik);
    if (nik.toLowerCase() === 'admin' || (await findUser(db, nik))) throw new HttpError(409, 'NIK sudah terdaftar');
    const row = { ...readFields(actor, { role: 'USER', ...body }), nik, password: await readPassword(body.password ?? '') };
    const { data, error } = await db.from('app_users').insert([row]).select(COLUMNS);
    if (error) throw new Error(error.message);
    return res.status(201).json({ data, error: null });
  }

  if (req.method === 'PATCH') {
    const body = readBody(req);
    const target = await findTarget(db, actor, body.nik);
    const fields = readFields(actor, body);
    if (body.password) fields.password = await readPassword(body.password);
    if (!Object.keys(fields).length) return res.status(200).json({ data: [publicUser(target)], error: null });
    const { data, error } = await db.from('app_users').update(fields).eq('nik', target.nik).select(COLUMNS);
    if (error) throw new Error(error.message);
    return res.status(200).json({ data, error: null });
  }

  const target = await findTarget(db, actor, req.query?.nik);
  if (target.nik === actor.nik) throw new HttpError(400, 'Akun yang sedang dipakai tidak dapat dihapus.');
  const { error } = await db.from('app_users').delete().eq('nik', target.nik);
  if (error) throw new Error(error.message);
  return res.status(200).json({ data: true, error: null });
});
