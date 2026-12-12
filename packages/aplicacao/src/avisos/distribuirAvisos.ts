import { sucesso, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import { entregarEmail } from './entregaDoEmail.ts';
import { entregarPush } from './entregaDoPush.ts';
import {
  agrupar,
  contas,
  emailUtilizavel,
  marcarTodos,
  somar,
  textoDos,
  ZERO,
  type Contas,
  type DependenciasDoDistribuidor,
  type DependenciasDoResumo,
  type Grupo,
} from './gruposDeAvisos.ts';

export type { DependenciasDoDistribuidor, DependenciasDoResumo } from './gruposDeAvisos.ts';

export type ResumoDaDistribuicao = Contas & { readonly avisos: number };

const LIMITE_DE_AVISOS = 200;

async function entregarCentral(dependencias: DependenciasDoDistribuidor, grupo: Grupo): Promise<Contas> {
  const falhas = await marcarTodos({
    repositorio: dependencias.avisos,
    avisos: grupo.avisos.filter((aviso) => !aviso.entregues.includes('central')),
    canal: 'central',
    situacao: 'entregue',
  });
  return contas({ falhas });
}

async function entregarGrupo(
  dependencias: DependenciasDoDistribuidor,
  grupo: Grupo,
  email: 'ligado' | 'desligado',
): Promise<Contas> {
  const central = await entregarCentral(dependencias, grupo);
  const push = await entregarPush(dependencias, grupo);
  const porEmail = await entregarEmail({ dependencias, grupo, email, reserva: push.reservaPorEmail });
  return somar(somar(central, push.contas), porEmail);
}

async function enviarResumo(dependencias: DependenciasDoResumo, grupo: Grupo): Promise<Contas> {
  const primeiro = grupo.avisos[0];
  if (primeiro === undefined || !emailUtilizavel(primeiro) || grupo.email === null) return ZERO;
  const envio = await dependencias.enviarEmail({
    para: grupo.email,
    assunto: `Central Máxima · resumo de ${grupo.assunto}`,
    texto: textoDos(grupo.avisos),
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
    let total = ZERO;
    for (const grupo of agrupar(pendentes.valor)) {
      total = somar(total, await entregarGrupo(dependencias, grupo, ligado.valor ? 'ligado' : 'desligado'));
    }
    return sucesso({ avisos: pendentes.valor.length, ...total });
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
      for (const grupo of agrupar(avisos.valor)) total = somar(total, await enviarResumo(dependencias, grupo));
    }
    return sucesso({ avisos: avisos.valor.length, ...total });
  };
}
