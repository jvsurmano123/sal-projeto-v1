import { canaisDoAviso, ehEmailDoDominioInterno, type CanalDoAviso, type CanaisPorTipoDeAviso } from '@central/dominio';
import type { criarEnviarEmail } from '../email/casos-de-uso/enviarEmail.ts';
import type { criarEnviarPush } from '../push/enviarPush.ts';
import type { AvisoPendente, RepositorioDosAvisos, SituacaoDaEntrega } from './portas.ts';

export type DependenciasDoDistribuidor = {
  readonly avisos: RepositorioDosAvisos;
  readonly enviarEmail: ReturnType<typeof criarEnviarEmail>;
  readonly enviarPush: ReturnType<typeof criarEnviarPush>;
};

export type DependenciasDoResumo = Omit<DependenciasDoDistribuidor, 'enviarPush'>;

export type Grupo = {
  readonly usuarioId: string;
  readonly assunto: string;
  readonly email: string | null;
  readonly canais: CanaisPorTipoDeAviso;
  readonly avisos: ReadonlyArray<AvisoPendente>;
};

export type Contas = {
  readonly emails: number;
  readonly pushes: number;
  readonly semCota: number;
  readonly descartados: number;
  readonly falhas: number;
};

export type Marcacoes = {
  readonly repositorio: RepositorioDosAvisos;
  readonly avisos: ReadonlyArray<AvisoPendente>;
  readonly canal: CanalDoAviso;
  readonly situacao: SituacaoDaEntrega;
};

export const ZERO: Contas = { emails: 0, pushes: 0, semCota: 0, descartados: 0, falhas: 0 };
const CANAIS_DESTA_CAMADA: ReadonlyArray<CanalDoAviso> = ['central', 'push', 'email'];

export function somar(a: Contas, b: Contas): Contas {
  return {
    emails: a.emails + b.emails,
    pushes: a.pushes + b.pushes,
    semCota: a.semCota + b.semCota,
    descartados: a.descartados + b.descartados,
    falhas: a.falhas + b.falhas,
  };
}

export function contas(mudancas: Partial<Contas>): Contas {
  return { ...ZERO, ...mudancas };
}

function chaveDoGrupo(aviso: AvisoPendente): string {
  return `${aviso.usuarioId}|${aviso.assunto === '' ? aviso.tipo : aviso.assunto}`;
}

export function agrupar(avisos: ReadonlyArray<AvisoPendente>): ReadonlyArray<Grupo> {
  const grupos = new Map<string, Grupo>();
  for (const aviso of avisos) {
    const chave = chaveDoGrupo(aviso);
    const atual = grupos.get(chave);
    grupos.set(
      chave,
      atual === undefined
        ? {
            usuarioId: aviso.usuarioId,
            assunto: aviso.assunto === '' ? aviso.tipo : aviso.assunto,
            email: aviso.email,
            canais: aviso.canais,
            avisos: [aviso],
          }
        : { ...atual, avisos: [...atual.avisos, aviso] },
    );
  }
  return [...grupos.values()];
}

export function canaisLigados(aviso: AvisoPendente): ReadonlyArray<CanalDoAviso> {
  return canaisDoAviso(aviso.canais, aviso.tipo, CANAIS_DESTA_CAMADA);
}

export function emailUtilizavel(aviso: AvisoPendente): boolean {
  return aviso.email !== null && aviso.email !== '' && !ehEmailDoDominioInterno(aviso.email);
}

export function assuntoDe(assunto: string, avisos: ReadonlyArray<AvisoPendente>): string {
  if (avisos.length === 1) return avisos[0]?.titulo ?? 'Central Máxima';
  return `Central Máxima · ${assunto}`;
}

export function textoDos(avisos: ReadonlyArray<AvisoPendente>): string {
  return avisos.map((aviso) => `${aviso.titulo}\n${aviso.texto}`).join('\n\n');
}

export async function marcarTodos({ repositorio, avisos, canal, situacao }: Marcacoes): Promise<number> {
  let falhas = 0;
  for (const aviso of avisos) {
    const marcado = await repositorio.marcarEntrega(aviso.id, canal, situacao);
    if (!marcado.ok) falhas += 1;
  }
  return falhas;
}
