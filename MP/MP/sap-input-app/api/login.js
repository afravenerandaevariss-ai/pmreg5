import {
  HttpError, cleanNik, createSession, findUser, getServiceClient, hashPassword, isHashed,
  isMasterAdmin, masterAdmin, publicUser, readBody, requireUser, verifyPassword, withErrors
} from './_lib/auth.js';

async function login(req, res, db) {
  const body = readBody(req);
  const nik = cleanNik(body.nik);
  const password = body.password == null ? '' : String(body.password);

  const user = isMasterAdmin(nik) ? masterAdmin() : await findUser(db, nik);
  if (!user || !(await verifyPassword(user.password, password))) {
    throw new HttpError(401, 'NIK atau password salah');
  }

  if (!isMasterAdmin(nik) && !isHashed(user.password)) {
    const hashed = await hashPassword(password);
    const { data, error } = await db
      .from('app_users')
      .update({ password: hashed })
      .eq('nik', user.nik)
      .select('nik');
    if (error) console.error('[/api/login] rehash:', error.code || error.message);
    else if (data?.length) user.password = hashed;
  }

  return res.status(200).json({ data: publicUser(user), token: createSession(user), error: null });
}

export default withErrors('login', ['GET', 'POST'], async (req, res) => {
  const db = getServiceClient();
  if (req.method === 'POST') return login(req, res, db);
  return res.status(200).json({ data: publicUser(await requireUser(req, db)), error: null });
});
