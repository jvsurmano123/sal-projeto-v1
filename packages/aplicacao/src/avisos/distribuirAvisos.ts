import {
  canaisDoAviso,
  ehEmailDoDominioInterno,
  sucesso,
  type CanalDoAviso,
  type CanaisPorTipoDeAviso,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import { criarEnviarEmail } from '../email/casos-de-uso/enviarEmail.ts';
import type { AvisoPendente, RepositorioDosAvisos, SituacaoDaEntrega } from './portas.ts';

export type ResumoDaDistribuicao = {
  readonly avisos: number;
  readonly emails: number;
  readonly semCota: number;
  readonly descartados: number;
  readonly falhas: number;
};

export type DependenciasDoDistribuidor = {
  readonly avisos: RepositorioDosAvisos;
  readonly enviarEmail: ReturnType<typeof criarEnviarEmail>;
};

type Grupo = {
  readonly usuarioId: string;
  readonly assunto: string;
  readonly email: string | null;
  readonly canais: CanaisPorTipoDeAviso;
  readonly avisos: ReadonlyArray<AvisoPendente>;
};

type Marcacao = {
  readonly avisoId: string;
  readonly canal: CanalDoAviso;
  readonly situacao: SituacaoDaEntrega;
};

type ResultadoDoEmail = {
  readonly emails: number;
  readonly semCota: number;
  readonly descartados: number;
  readonly falhas: number;
};

const ZERO: ResultadoDoEmail = { emails: 0, semCota: 0, descartados: 0, falhas: 0 };
const LIMITE_DE_AVISOS = 200;
const CANAIS_DESTA_CAMADA: ReadonlyArray<CanalDoAviso> = ['central', 'email'];

function grupoDe(aviso: AvisoPendente): string {
  return `${aviso.usuarioId}|${aviso.assunto === '' ? aviso.tipo : aviso.assunto}`;
}

function agrupar(avisos: ReadonlyArray<AvisoPendente>): ReadonlyArray<Grupo> {
  const grupos = new Map<
    string,
    { usuarioId: string; assunto: string; email: string | null; canais: CanaisPorTipoDeAviso; avisos: AvisoPendente[] }
  >();
  for (const aviso of avisos) {
    const chave = grupoDe(aviso);
    const atual = grupos.get(chave);
    if (atual === undefined) {
      grupos.set(chave, {
        usuarioId: aviso.usuarioId,
        assunto: aviso.assunto === '' ? aviso.tipo : aviso.assunto,
        email: aviso.email,
        canais: aviso.canais,
        avisos: [aviso],
      });
    } else {
      atual.avisos.push(aviso);
    }
  }
  return [...grupos.values()];
}

function emailUtilizavel(aviso: AvisoPendente): boolean {
  return aviso.email !== null && aviso.email !== '' && !ehEmailDoDominioInterno(aviso.email);
}

function podeReceberEmail(aviso: AvisoPendente): boolean {
  return (
    !aviso.entregues.includes('email') &&
    emailUtilizavel(aviso) &&
    canaisDoAviso(aviso.canais, aviso.tipo, CANAIS_DESTA_CAMADA).includes('email')
  );
}

function assuntoDoGrupo(grupo: Grupo): string {
  if (grupo.avisos.length === 1) return grupo.avisos[0]?.titulo ?? 'Central Máxima';
  return `Central Máxima · ${grupo.assunto}`;
}

function textoDoGrupo(grupo: Grupo): string {
  return grupo.avisos.map((aviso) => `${aviso.titulo}\n${aviso.texto}`).join('\n\n');
}

async function marcar(repositorio: RepositorioDosAvisos, { avisoId, canal, situacao }: Marcacao): Promise<boolean> {
  const marcado = await repositorio.marcarEntrega(avisoId, canal, situacao);
  return marcado.ok;
}

async function entregarCentral(repositorio: RepositorioDosAvisos, grupo: Grupo): Promise<number> {
  let falhas = 0;
  for (const aviso of grupo.avisos) {
    if (aviso.entregues.includes('central')) continue;
    if (!(await marcar(repositorio, { avisoId: aviso.id, canal: 'central', situacao: 'entregue' }))) falhas += 1;
  }
  return falhas;
}

async function marcarCandidatos(
  repositorio: RepositorioDosAvisos,
  candidatos: ReadonlyArray<AvisoPendente>,
  situacao: SituacaoDaEntrega,
): Promise<void> {
  for (const aviso of candidatos) {
    await marcar(repositorio, { avisoId: aviso.id, canal: 'email', situacao });
  }
}

async function dispensarEmail(repositorio: RepositorioDosAvisos, grupo: Grupo): Promise<ResultadoDoEmail> {
  const semDecisao = grupo.avisos.filter((aviso) => !aviso.entregues.includes('email'));
  await marcarCandidatos(repositorio, semDecisao, 'descartado');
  return { emails: 0, semCota: 0, descartados: semDecisao.length, falhas: 0 };
}

async function entregarEmail(
  dependencias: DependenciasDoDistribuidor,
  grupo: Grupo,
  email: 'ligado' | 'desligado',
): Promise<ResultadoDoEmail> {
  const candidatos = grupo.avisos.filter(podeReceberEmail);
  if (email === 'desligado' || candidatos.length === 0 || grupo.email === null) {
    return dispensarEmail(dependencias.avisos, grupo);
  }
  const envio = await dependencias.enviarEmail({
    para: grupo.email,
    assunto: assuntoDoGrupo(grupo),
    texto: textoDoGrupo(grupo),
    tipo: 'aviso',
  });
  if (!envio.ok) {
    const situacao: SituacaoDaEntrega = envio.erro.codigo === 'sem_cota' ? 'sem_cota' : 'falhou';
    await marcarCandidatos(dependencias.avisos, candidatos, situacao);
    return situacao === 'sem_cota'
      ? { emails: 0, semCota: candidatos.length, descartados: 0, falhas: 0 }
      : { emails: 0, semCota: 0, descartados: 0, falhas: candidatos.length };
  }
  if (envio.valor.situacao === 'descartado') {
    await marcarCandidatos(dependencias.avisos, candidatos, 'descartado');
    return { emails: 0, semCota: 0, descartados: candidatos.length, falhas: 0 };
  }
  await marcarCandidatos(dependencias.avisos, candidatos, 'entregue');
  return { emails: 1, semCota: 0, descartados: 0, falhas: 0 };
}

async function enviarResumo(dependencias: DependenciasDoDistribuidor, grupo: Grupo): Promise<ResultadoDoEmail> {
  const primeiro = grupo.avisos[0];
  if (primeiro === undefined || !emailUtilizavel(primeiro) || grupo.email === null) return ZERO;
  const envio = await dependencias.enviarEmail({
    para: grupo.email,
    assunto: `Central Máxima · resumo de ${grupo.assunto}`,
    texto: textoDoGrupo(grupo),
    tipo: 'resumo',
  });
  if (envio.ok && envio.valor.situacao === 'enviado') return { emails: 1, semCota: 0, descartados: 0, falhas: 0 };
  if (envio.ok) {
    return { emails: 0, semCota: 0, descartados: grupo.avisos.length, falhas: 0 };
  }
  return { emails: 0, semCota: 0, descartados: 0, falhas: grupo.avisos.length };
}

export function criarDistribuirAvisos(dependencias: DependenciasDoDistribuidor) {
  return async (): Promise<Resultado<ResumoDaDistribuicao, FalhaDeConexao>> => {
    const [pendentes, ligado] = await Promise.all([
      dependencias.avisos.lerPendentes(LIMITE_DE_AVISOS),
      dependencias.avisos.emailLigado(),
    ]);
    if (!pendentes.ok) return pendentes;
    if (!ligado.ok) return ligado;
    let avisos = 0;
    let emails = 0;
    let semCota = 0;
    let descartados = 0;
    let falhas = 0;
    for (const grupo of agrupar(pendentes.valor)) {
      avisos += grupo.avisos.length;
      falhas += await entregarCentral(dependencias.avisos, grupo);
      const resultado = await entregarEmail(dependencias, grupo, ligado.valor ? 'ligado' : 'desligado');
      emails += resultado.emails;
      semCota += resultado.semCota;
      descartados += resultado.descartados;
      falhas += resultado.falhas;
    }
    return sucesso({ avisos, emails, semCota, descartados, falhas });
  };
}

export function criarResumirAvisos(dependencias: DependenciasDoDistribuidor) {
  return async (): Promise<Resultado<ResumoDaDistribuicao, FalhaDeConexao>> => {
    const [avisos, ligado] = await Promise.all([
      dependencias.avisos.lerParaResumo(),
      dependencias.avisos.emailLigado(),
    ]);
    if (!avisos.ok) return avisos;
    if (!ligado.ok) return ligado;
    let emails = 0;
    let semCota = 0;
    let descartados = 0;
    let falhas = 0;
    if (ligado.valor) {
      for (const grupo of agrupar(avisos.valor)) {
        const resultado = await enviarResumo(dependencias, grupo);
        emails += resultado.emails;
        semCota += resultado.semCota;
        descartados += resultado.descartados;
        falhas += resultado.falhas;
      }
    }
    return sucesso({ avisos: avisos.valor.length, emails, semCota, descartados, falhas });
  };
}
