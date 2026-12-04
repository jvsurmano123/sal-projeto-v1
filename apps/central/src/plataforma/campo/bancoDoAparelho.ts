import type { FotoPendente, ItemDaFila, PerfilDoCampo } from '@central/aplicacao';
import type { PacoteDoCampo } from '@central/dominio';
import { Dexie, type EntityTable } from 'dexie';

export type LinhaDaFila = ItemDaFila & { readonly id: string };

export type AudioGuardado = {
  readonly id: string;
  readonly fazendaId: string;
  readonly duracaoEmSegundos: number;
  readonly gravadoEm: string;
  readonly transcricao: string | null;
  readonly audio: Blob | null;
};

export class BancoDoAparelho extends Dexie {
  declare readonly pacotes: EntityTable<PacoteDoCampo, 'fazendaId'>;
  declare readonly fila: EntityTable<LinhaDaFila, 'id'>;
  declare readonly perfis: EntityTable<PerfilDoCampo, 'usuarioId'>;
  declare readonly audios: EntityTable<AudioGuardado, 'id'>;
  declare readonly fotos: EntityTable<FotoPendente, 'id'>;

  constructor(nome: string) {
    super(nome);
    this.version(1).stores({
      pacotes: 'fazendaId',
      fila: 'id, fazendaId, ordem, [fazendaId+ordem]',
      perfis: 'usuarioId',
      audios: 'id, fazendaId',
    });
    this.version(2).stores({
      fotos: 'id, fazendaId, eventoId, [fazendaId+eventoId]',
    });
  }
}

export const NOME_DO_BANCO_DO_APARELHO = 'central-campo';

export function abrirBancoDoAparelho(nome: string = NOME_DO_BANCO_DO_APARELHO): BancoDoAparelho {
  return new BancoDoAparelho(nome);
}
