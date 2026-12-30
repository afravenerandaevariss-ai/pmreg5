import {
  HttpError, MIN_PASSWORD, createSession, getServiceClient, hashPassword, isMasterAdmin,
  readBody, requireUser, roleOf, verifyPassword, withErrors
} from './_lib/auth.js';

export default withErrors('password', ['POST'], async (req, res) => {
  const db = getServiceClient();
  const user = await requireUser(req, db);
  if (roleOf(user) === 'TRIAL') throw new HttpError(403, 'Akun TRIAL tidak dapat mengubah password.');
  if (isMasterAdmin(user.nik)) throw new HttpError(400, 'Password akun Admin diatur di server.');

  const body = readBody(req);
  const next = String(body.new ?? '');
  if (!(await verifyPassword(user.password, String(body.current ?? '')))) {
    throw new HttpError(400, 'Password saat ini salah.');
  }
  if (next.trim().length < MIN_PASSWORD) throw new HttpError(400, `Password baru minimal ${MIN_PASSWORD} karakter.`);

  const password = await hashPassword(next);
  const { data, error } = await db.from('app_users').update({ password }).eq('nik', user.nik).select('nik');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new HttpError(404, 'User tidak ditemukan');
  return res.status(200).json({ data: true, token: createSession({ ...user, password }), error: null });
});
