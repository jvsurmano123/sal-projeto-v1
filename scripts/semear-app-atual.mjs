import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { urlDoBancoLocal, semear } from './semear-banco.mjs';

export const ARQUIVO_DO_SEED_APP_ATUAL = 'supabase/seed/app_atual.sql';
export const SENHA_LOCAL_DO_SEED_APP_ATUAL = 'semente-local-313';
export const USUARIOS_DO_SEED_APP_ATUAL = [
  { email: 'consultora.exemplo@maxima.test', papel: 'controller', fazenda: 'Fazenda Exemplo' },
  { email: 'admin@fazendaexemplo.test', papel: 'admin', fazenda: 'Fazenda Exemplo' },
  { email: 'capataz@fazendaexemplo.test', papel: 'foreman', fazenda: 'Fazenda Exemplo' },
  { email: 'vaqueiro@fazendaexemplo.test', papel: 'cowboy', fazenda: 'Fazenda Exemplo' },
  { email: 'consultor.boavista@maxima.test', papel: 'controller', fazenda: 'Sítio Boa Vista' },
  { email: 'admin@sitioboavista.test', papel: 'admin', fazenda: 'Sítio Boa Vista' },
  { email: 'sem.fazenda@sitioboavista.test', papel: 'cowboy', fazenda: null },
];

export function semearAppAtual(url, raiz, executar) {
  return semear(url, raiz, executar, ARQUIVO_DO_SEED_APP_ATUAL);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  const resultado = semearAppAtual(process.env.BANCO_URL || urlDoBancoLocal(process.env), raiz);
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
  console.log(`ok: dados sintéticos do app atual recriados no schema public de ${resultado.destino}`);
  console.log(`usuários (senha local "${SENHA_LOCAL_DO_SEED_APP_ATUAL}"):`);
  USUARIOS_DO_SEED_APP_ATUAL.forEach(({ email, papel, fazenda }) =>
    console.log(`  ${papel.padEnd(11)} ${email.padEnd(32)} ${fazenda ?? 'sem fazenda'}`),
  );
}
