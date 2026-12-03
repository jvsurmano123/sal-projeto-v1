import type { ItemDaFila, PerfilDoCampo } from '@central/aplicacao';
import type { PacoteDoCampo } from '@central/dominio';
import { Dexie, type EntityTable } from 'dexie';

export type LinhaDaFila = ItemDaFila & { readonly id: string };

export type AudioGuardado = {
  readonly id: string;
  readonly fazendaId: string;
  readonly duracaoEmSegundos: number;
  readonly gravadoEm: string;
  readonly transcricao: string | null;
};

export type BancoDoAparelho = Dexie & {
  readonly pacotes: EntityTable<PacoteDoCampo, 'fazendaId'>;
  readonly fila: EntityTable<LinhaDaFila, 'id'>;
  readonly perfis: EntityTable<PerfilDoCampo, 'usuarioId'>;
  readonly audios: EntityTable<AudioGuardado, 'id'>;
};

export const NOME_DO_BANCO_DO_APARELHO = 'central-campo';

export function abrirBancoDoAparelho(nome: string = NOME_DO_BANCO_DO_APARELHO): BancoDoAparelho {
  const banco = new Dexie(nome) as BancoDoAparelho;
  banco.version(1).stores({
    pacotes: 'fazendaId',
    fila: 'id, fazendaId, ordem, [fazendaId+ordem]',
    perfis: 'usuarioId',
    audios: 'id, fazendaId',
  });
  return banco;
}
