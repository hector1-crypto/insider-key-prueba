/* Uploaded studies: the type is decided by the bytes, never by the name or type that the request declares; stored outside public/ under a random name. */
import { createReadStream, mkdirSync, statSync, writeFileSync, unlinkSync } from '../node.mjs';
import { join } from '../node.mjs';
import { randomBytes } from '../node.mjs';
import { audit, transaction } from './db.mjs';
import { fail, newId } from './util.mjs';

export const MAX_FILE = 25 * 1024 * 1024;
const OFFICE = 'application/vnd.openxmlformats-officedocument.';
const TYPES = {
  pdf: { mime: 'application/pdf', inline: true }, png: { mime: 'image/png', inline: true }, jpg: { mime: 'image/jpeg', inline: true },
  docx: { mime: OFFICE + 'wordprocessingml.document' }, pptx: { mime: OFFICE + 'presentationml.presentation' },
};
function typeOf(b) {
  const starts = (...x) => x.every((v, i) => b[i] === v);
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
  if (starts(0xff, 0xd8, 0xff)) return 'jpg';
  if (starts(0x50, 0x4b, 0x03, 0x04) && b.includes('[Content_Types].xml')) return b.includes('word/document.xml') ? 'docx' : b.includes('ppt/presentation.xml') ? 'pptx' : null;
  return null;
}
/* Only a label for the download: folders, control characters and quotes are removed, and the extension follows the real type. */
const cleanName = (name, ext) => ((name.split(/[\\/]/).pop().replace(/[\p{C}"<>|:*?]/gu, '').replace(/\.[a-z0-9]{1,5}$/i, '').replace(/^[.\s]+/, '').trim() || 'study').slice(0, 120)) + '.' + ext;

export function saveFile({ db, filesDir, at, by }, patientId, { name = '' }, bytes) {
  const ext = typeOf(bytes), meta = TYPES[ext];
  if (!meta) throw fail.bad('Only PDF, PNG, JPEG, DOCX or PPTX files are accepted.', 'Solo se aceptan archivos PDF, PNG, JPEG, DOCX o PPTX.', 'file_type');
  const id = newId(), stored = randomBytes(24).toString('hex'), path = join(filesDir, stored);
  mkdirSync(filesDir, { recursive: true, mode: 0o700 }); writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 });
  try {
    transaction(db, () => {
      db.prepare('INSERT INTO files(id,patient_id,stored,name,mime,size,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').run(id, patientId, stored, cleanName(name, ext), meta.mime, bytes.length, by, new Date(at).toISOString());
      audit(db, 'file_uploaded', { by, patient: patientId, detail: id, at });
    });
  } catch (e) { unlinkSync(path); throw e; }
  return { file_id: id, file_name: cleanName(name, ext) };
}
export function openFile(filesDir, f) {
  const path = join(filesDir, f.stored), ext = Object.keys(TYPES).find(k => TYPES[k].mime === f.mime), ascii = f.name.normalize('NFD').replace(/[^\x20-\x7e]/g, '');
  let size; try { size = statSync(path).size; } catch { throw fail.missing(); }
  const disposition = `${TYPES[ext]?.inline ? 'inline' : 'attachment'}; filename="${ascii || 'study.' + ext}"; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`;
  return { stream: createReadStream(path), headers: { 'Content-Type': f.mime, 'Content-Length': size, 'Content-Disposition': disposition } };
}
