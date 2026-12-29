import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { request } from 'node:http';
import { clinic } from './helpers.mjs';

const PDF = Buffer.from('%PDF-1.4\ninvented'), PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]), JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]), zip = inner => Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.from('[Content_Types].xml ' + inner)]);
async function setup() {
  const c = await clinic(), a = c.patient('Invented Alma'), b = c.patient('Other Bruno'); c.user('alma', 'patient', { patient_id: a.id }); c.user('bruno', 'patient', { patient_id: b.id });
  for (const [n, r] of [['doc', 'physician'], ['guide', 'insider_guide'], ['prac', 'practitioner'], ['nut', 'nutritionist'], ['fin', 'admin_finance'], ['mkt', 'marketing']]) c.user(n, r);
  return { c, a, b, dr: await c.as('doc') };
}

test('type is decided by the content', async () => {
  const { c, a, dr } = await setup(), up = (bytes, name = 'x.pdf', type = 'application/pdf') => dr('POST', `/patients/${a.id}/files?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, bytes);
  for (const [bytes, mime, kind] of [[PDF, 'application/pdf', 'inline'], [PNG, 'image/png', 'inline'], [JPG, 'image/jpeg', 'inline'], [zip('word/document.xml'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'attachment'], [zip('ppt/presentation.xml'), 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'attachment']]) {
    const r = await up(bytes); assert.equal(r.status, 200, r.text); const f = await dr('GET', '/files/' + r.body.file_id); assert.equal(f.headers.get('content-type'), mime); assert.match(f.headers.get('content-disposition'), new RegExp('^' + kind)); assert.equal(f.headers.get('x-content-type-options'), 'nosniff'); assert.equal(f.headers.get('cache-control'), 'no-store');
  }
  for (const bytes of [Buffer.from('<html><script>alert(1)</script>'), Buffer.from('MZ program'), zip('xl/workbook.xml'), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), Buffer.from(' %PDF-1.4')]) assert.deepEqual([(await up(bytes)).status, (await up(bytes)).body.error], [400, 'file_type']);
  assert.equal(readdirSync(join(c.dir, 'files')).length, 5);
});

test('names cannot choose a place on the disk or break the header', async () => {
  const { c, a, dr } = await setup();
  for (const [name, want] of [['../../../etc/passwd', 'passwd.pdf'], ['..\\..\\x.exe', 'x.pdf'], ['a"\r\nSet-Cookie: x=1.pdf', 'aSet-Cookie x=1.pdf'], ['', 'study.pdf'], ['.env', 'study.pdf'], ['Análisis Ñ.pdf', 'Análisis Ñ.pdf']]) {
    const r = await dr('POST', `/patients/${a.id}/files?name=${encodeURIComponent(name)}`, PDF), f = await dr('GET', '/files/' + r.body.file_id), d = f.headers.get('content-disposition');
    assert.equal(decodeURIComponent(d.split("UTF-8''")[1]), want, name); assert.equal(f.headers.get('set-cookie'), null);
  }
  const stored = readdirSync(join(c.dir, 'files')); assert.ok(stored.every(x => /^[0-9a-f]{48}$/.test(x))); assert.equal(statSync(join(c.dir, 'files', stored[0])).mode & 0o777, 0o600); assert.deepEqual(readdirSync(c.dir).filter(x => !x.startsWith('test.db')), ['files']);
  for (const id of ['..%2ftest.db', '..', '%2e%2e%2ftest.db', stored[0]]) assert.equal((await dr('GET', '/files/' + id)).status, 404, id);
});

test('25 MB is the limit, declared or not', async () => {
  const { c, a, dr } = await setup(), send = (size, declared) => new Promise((ok, no) => {
    const r = request({ host: '127.0.0.1', port: c.port, method: 'POST', path: `/api/patients/${a.id}/files?name=x.pdf`, headers: { Origin: c.base, 'X-IK': '1', Cookie: dr.cookie, ...(declared ? { 'Content-Length': size } : { 'Transfer-Encoding': 'chunked' }) } }, res => { res.resume(); ok(res.statusCode); });
    r.on('error', no); const chunk = Buffer.alloc(1024 * 1024, 1); PDF.copy(chunk); let left = size; const next = () => { while (left > 0) { const n = Math.min(left, chunk.length); left -= n; if (!r.write(chunk.subarray(0, n))) return r.once('drain', next); } r.end(); }; next();
  });
  assert.equal(await send(25 * 1024 * 1024, true), 200); assert.equal(await send(25 * 1024 * 1024 + 1, true), 413); assert.equal(await send(26 * 1024 * 1024, false), 413);
  for (const declared of [true, false]) assert.equal(await send(60 * 1024 * 1024, declared), 413, 'the reason arrives even when much more is on its way'); assert.equal(readdirSync(join(c.dir, 'files')).length, 1);
});

test('who opens a file', async () => {
  const { c, a, b, dr } = await setup(), id = (await dr('POST', `/patients/${a.id}/files?name=x.pdf`, PDF)).body.file_id, get = async who => (await (await c.as(who))('GET', '/files/' + id)).status;
  assert.deepEqual(await Promise.all(['doc', 'guide', 'alma', 'bruno', 'prac', 'nut', 'fin', 'mkt'].map(get)), [200, 200, 404, 404, 404, 404, 404, 404]);
  const url = `/patients/${a.id}/records`, study = (await dr('POST', url, { kind: 'study', data: { name: 'Labs', type: 'labs', file_id: id } })).body; assert.equal(await get('alma'), 404, 'draft');
  await dr('POST', `/records/${study.id}/publish`, {}); assert.deepEqual(await Promise.all(['alma', 'bruno'].map(get)), [200, 404]);
  assert.equal((await dr('POST', `/patients/${b.id}/records`, { kind: 'study', data: { name: 'Labs', type: 'labs', file_id: id }, status: 'published' })).status, 400, 'a file cannot be linked to another patient');
  c.db.prepare("UPDATE patients SET data=json_set(data,'$.state','in_studies') WHERE id=?").run(a.id); assert.equal(await get('alma'), 404, 'health is not open yet'); c.db.prepare("UPDATE patients SET data=json_set(data,'$.state','active') WHERE id=?").run(a.id);
  await dr('POST', `/records/${study.id}/archive`, {}); assert.equal(await get('alma'), 404, 'archived');
  for (const [who, want] of [['guide', 403], ['nut', 404], ['fin', 403], ['alma', 403]]) assert.equal((await (await c.as(who))('POST', `/patients/${a.id}/files?name=x.pdf`, PDF)).status, want, who);
});
