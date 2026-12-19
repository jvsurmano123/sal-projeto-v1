import { readFileSync } from 'node:fs';
import { publicEncrypt, constants } from 'node:crypto';

const PROJETO_DE_PRODUCAO = 'ayilvxvjutisbaukhmyw';
const ORIGEM_DO_APP = 'https://central-maxima.vercel.app';
const FORMATO_DO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cabecalhos(chave) {
  return chave.split('.').length === 3 ? { apikey: chave, Authorization: `Bearer ${chave}` } : { apikey: chave };
}

function falhar(motivo) {
  console.log(`::error::${motivo}`);
  process.exit(1);
}

const evento = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));
const email = String(evento?.inputs?.email ?? '').trim().toLowerCase();
const chavePublica = Buffer.from(String(evento?.inputs?.chave_publica ?? ''), 'base64').toString('utf8');
if (email) console.log(`::add-mask::${email}`);
if (process.env.GITHUB_REF !== 'refs/heads/main') falhar('só roda na main.');
if (process.env.SUPABASE_PROJECT_REF !== PROJETO_DE_PRODUCAO) falhar('só roda no projeto de produção da Central.');
if (!FORMATO_DO_EMAIL.test(email)) falhar('e-mail inválido.');
if (!chavePublica.includes('BEGIN PUBLIC KEY')) falhar('chave pública inválida.');
const chave = process.env.SUPABASE_SECRET_KEY ?? '';
if (!chave) falhar('falta a chave do servidor.');

const resposta = await fetch(`https://${PROJETO_DE_PRODUCAO}.supabase.co/auth/v1/admin/generate_link`, {
  method: 'POST',
  headers: { ...cabecalhos(chave), 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'recovery', email }),
});
const corpo = await resposta.json().catch(() => null);
const hash = corpo?.hashed_token ?? corpo?.properties?.hashed_token;
if (!resposta.ok || typeof hash !== 'string') falhar(`o Auth não gerou o link (HTTP ${resposta.status}).`);
const link = `${ORIGEM_DO_APP}/entrar/nova-senha?token_hash=${encodeURIComponent(hash)}&type=recovery`;
const cifrado = publicEncrypt(
  { key: chavePublica, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
  Buffer.from(link, 'utf8'),
).toString('base64');
console.log('ok: link gerado e cifrado (só a chave privada de quem pediu abre).');
console.log(`LINK_CIFRADO=${cifrado}`);
