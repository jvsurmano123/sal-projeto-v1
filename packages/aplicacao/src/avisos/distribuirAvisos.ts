import {
  canaisDoAviso,
  destinoDoAvisoNoPush,
  ehEmailDoDominioInterno,
  sucesso,
  type CanalDoAviso,
  type CanaisPorTipoDeAviso,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import { criarEnviarEmail } from '../email/casos-de-uso/enviarEmail.ts';
import { criarEnviarPush } from '../push/enviarPush.ts';
import type { AvisoPendente, RepositorioDosAvisos, SituacaoDaEntrega } from './portas.ts';

export type ResumoDaDistribuicao = {
  readonly avisos: number;
  readonly emails: number;
  readonly pushes: number;
  readonly semCota: number;
  readonly descartados: number;
  readonly falhas: number;
};

export type DependenciasDoDistribuidor = {
  readonly avisos: RepositorioDosAvisos;
  readonly enviarEmail: ReturnType<typeof criarEnviarEmail>;
  readonly enviarPush: ReturnType<typeof criarEnviarPush>;
};

export type DependenciasDoResumo = Omit<DependenciasDoDistribuidor, 'enviarPush'>;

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

type Contas = {
  readonly emails: number;
  readonly pushes: number;
  readonly semCota: number;
  readonly descartados: number;
  readonly falhas: number;
};

type ResultadoDoPush = {
  readonly contas: Contas;
  readonly reservaPorEmail: ReadonlySet<string>;
};

const ZERO: Contas = { emails: 0, pushes: 0, semCota: 0, descartados: 0, falhas: 0 };
const SEM_RESERVA: ReadonlySet<string> = new Set();
const LIMITE_DE_AVISOS = 200;
const CANAIS_DESTA_CAMADA: ReadonlyArray<CanalDoAviso> = ['central', 'push', 'email'];

function somar(a: Contas, b: Contas): Contas {
  return {
    emails: a.emails + b.emails,
    pushes: a.pushes + b.pushes,
    semCota: a.semCota + b.semCota,
    descartados: a.descartados + b.descartados,
    falhas: a.falhas + b.falhas,
  };
}

function contas(mudancas: Partial<Contas>): Contas {
  return { ...ZERO, ...mudancas };
}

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

function canaisLigados(aviso: AvisoPendente): ReadonlyArray<CanalDoAviso> {
  return canaisDoAviso(aviso.canais, aviso.tipo, CANAIS_DESTA_CAMADA);
}

function emailUtilizavel(aviso: AvisoPendente): boolean {
  return aviso.email !== null && aviso.email !== '' && !ehEmailDoDominioInterno(aviso.email);
}

function podeReceberEmail(aviso: AvisoPendente, reserva: ReadonlySet<string>): boolean {
  return (
    !aviso.entregues.includes('email') &&
    emailUtilizavel(aviso) &&
    (canaisLigados(aviso).includes('email') || aviso.reservaPorEmail || reserva.has(aviso.id))
  );
}

function querPush(aviso: AvisoPendente): boolean {
  return canaisLigados(aviso).includes('push');
}

function assuntoDe(assunto: string, avisos: ReadonlyArray<AvisoPendente>): string {
  if (avisos.length === 1) return avisos[0]?.titulo ?? 'Central Máxima';
  return `Central Máxima · ${assunto}`;
}

function textoDoGrupo(grupo: Grupo): string {
  return grupo.avisos.map((aviso) => `${aviso.titulo}\n${aviso.texto}`).join('\n\n');
}

function textoDoPush(avisos: ReadonlyArray<AvisoPendente>): string {
  const [unico] = avisos;
  if (avisos.length === 1 && unico !== undefined) return unico.texto;
  return avisos.map((aviso) => aviso.titulo).join('\n');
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
  canal: CanalDoAviso,
  situacao: SituacaoDaEntrega,
): Promise<void> {
  for (const aviso of candidatos) {
    await marcar(repositorio, { avisoId: aviso.id, canal, situacao });
  }
}

async function entregarPush(dependencias: DependenciasDoDistribuidor, grupo: Grupo): Promise<ResultadoDoPush> {
  const semDecisao = grupo.avisos.filter((aviso) => !aviso.entregues.includes('push'));
  const candidatos = semDecisao.filter(querPush);
  const dispensados = semDecisao.filter((aviso) => !querPush(aviso));
  await marcarCandidatos(dependencias.avisos, dispensados, 'push', 'descartado');
  const [primeiro] = candidatos;
  if (primeiro === undefined) return { contas: ZERO, reservaPorEmail: SEM_RESERVA };
  const envio = await dependencias.enviarPush({
    usuarioId: grupo.usuarioId,
    mensagem: {
      titulo: assuntoDe(grupo.assunto, candidatos),
      texto: textoDoPush(candidatos),
      destino: destinoDoAvisoNoPush({
        tipo: primeiro.tipo,
        tipoDaPessoa: primeiro.tipoDaPessoa,
        fazendaId: primeiro.fazendaId,
      }),
      etiqueta: `aviso:${grupo.assunto}`,
    },
  });
  if (envio.ok && envio.valor.situacao === 'enviado') {
    await marcarCandidatos(dependencias.avisos, candidatos, 'push', 'entregue');
    return { contas: contas({ pushes: 1 }), reservaPorEmail: SEM_RESERVA };
  }
  if (envio.ok || envio.erro.codigo === 'servico_desligado') {
    for (const aviso of candidatos) await dependencias.avisos.marcarPushSemInscricao(aviso.id);
    return {
      contas: contas({ descartados: candidatos.length }),
      reservaPorEmail: new Set(candidatos.map((aviso) => aviso.id)),
    };
  }
  if (envio.erro.codigo === 'sem_cota') {
    await marcarCandidatos(dependencias.avisos, candidatos, 'push', 'sem_cota');
    return { contas: contas({ semCota: candidatos.length }), reservaPorEmail: SEM_RESERVA };
  }
  await marcarCandidatos(dependencias.avisos, candidatos, 'push', 'falhou');
  return { contas: contas({ falhas: candidatos.length }), reservaPorEmail: SEM_RESERVA };
}

async function dispensarEmail(repositorio: RepositorioDosAvisos, grupo: Grupo): Promise<Contas> {
  const semDecisao = grupo.avisos.filter((aviso) => !aviso.entregues.includes('email'));
  await marcarCandidatos(repositorio, semDecisao, 'email', 'descartado');
  return contas({ descartados: semDecisao.length });
}

async function entregarEmail(
  dependencias: DependenciasDoDistribuidor,
  grupo: Grupo,
  email: 'ligado' | 'desligado',
  reserva: ReadonlySet<string>,
): Promise<Contas> {
  const candidatos = grupo.avisos.filter((aviso) => podeReceberEmail(aviso, reserva));
  if (email === 'desligado' || candidatos.length === 0 || grupo.email === null) {
    return dispensarEmail(dependencias.avisos, grupo);
  }
  const envio = await dependencias.enviarEmail({
    para: grupo.email,
    assunto: assuntoDe(grupo.assunto, candidatos),
    texto: textoDoGrupo({ ...grupo, avisos: candidatos }),
    tipo: 'aviso',
  });
  const dispensados = grupo.avisos.filter((aviso) => !aviso.entregues.includes('email') && !candidatos.includes(aviso));
  await marcarCandidatos(dependencias.avisos, dispensados, 'email', 'descartado');
  if (!envio.ok) {
    const situacao: SituacaoDaEntrega = envio.erro.codigo === 'sem_cota' ? 'sem_cota' : 'falhou';
    await marcarCandidatos(dependencias.avisos, candidatos, 'email', situacao);
    return situacao === 'sem_cota' ? contas({ semCota: candidatos.length }) : contas({ falhas: candidatos.length });
  }
  if (envio.valor.situacao === 'descartado') {
    await marcarCandidatos(dependencias.avisos, candidatos, 'email', 'descartado');
    return contas({ descartados: candidatos.length });
  }
  await marcarCandidatos(dependencias.avisos, candidatos, 'email', 'entregue');
  return contas({ emails: 1 });
}

async function enviarResumo(dependencias: DependenciasDoResumo, grupo: Grupo): Promise<Contas> {
  const primeiro = grupo.avisos[0];
  if (primeiro === undefined || !emailUtilizavel(primeiro) || grupo.email === null) return ZERO;
  const envio = await dependencias.enviarEmail({
    para: grupo.email,
    assunto: `Central Máxima · resumo de ${grupo.assunto}`,
    texto: textoDoGrupo(grupo),
    tipo: 'resumo',
  });
  if (envio.ok && envio.valor.situacao === 'enviado') return contas({ emails: 1 });
  if (envio.ok) return contas({ descartados: grupo.avisos.length });
  return contas({ falhas: grupo.avisos.length });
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
    let total = ZERO;
    for (const grupo of agrupar(pendentes.valor)) {
      avisos += grupo.avisos.length;
      total = somar(total, contas({ falhas: await entregarCentral(dependencias.avisos, grupo) }));
      const push = await entregarPush(dependencias, grupo);
      total = somar(total, push.contas);
      total = somar(
        total,
        await entregarEmail(dependencias, grupo, ligado.valor ? 'ligado' : 'desligado', push.reservaPorEmail),
      );
    }
    return sucesso({ avisos, ...total });
  };
}

export function criarResumirAvisos(dependencias: DependenciasDoResumo) {
  return async (): Promise<Resultado<ResumoDaDistribuicao, FalhaDeConexao>> => {
    const [avisos, ligado] = await Promise.all([
      dependencias.avisos.lerParaResumo(),
      dependencias.avisos.emailLigado(),
    ]);
    if (!avisos.ok) return avisos;
    if (!ligado.ok) return ligado;
    let total = ZERO;
    if (ligado.valor) {
      for (const grupo of agrupar(avisos.valor)) {
        total = somar(total, await enviarResumo(dependencias, grupo));
      }
    }
    return sucesso({ avisos: avisos.valor.length, ...total });
  };
}
