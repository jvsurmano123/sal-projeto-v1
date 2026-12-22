import type { FotoPendente, ItemDaFila } from '@central/aplicacao';
import type { FatoDoCampo, UsuarioParaAutorizar } from '@central/dominio';
import { HOJE_NO_CAMPO, lancamentoDeTeste, type pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { act, screen } from '@testing-library/react';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from './renderizarNoCampo.tsx';

export const ANA = { autorId: 'ana', autorNome: 'Ana' };
const FATO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 6,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

type NovoItem = Omit<ItemDaFila, 'ordem'>;

let sequencia = 0;

export function novoItem(ajustes: Partial<Omit<NovoItem, 'lancamento'>> = {}, fato: FatoDoCampo = FATO): NovoItem {
  sequencia += 1;
  const id = `01900000-0000-7000-9100-${String(sequencia).padStart(12, '0')}`;
  return {
    fazendaId: I.fazenda,
    autorId: I.usuario,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao: 'aguardando_envio',
    erro: null,
    enviadoEm: null,
    ...ajustes,
    lancamento: { ...lancamentoDeTeste(fato), id },
  };
}

export function novaFoto(eventoId: string, codigo: string | null = null): FotoPendente {
  sequencia += 1;
  return {
    id: `foto-${String(sequencia)}`,
    fazendaId: I.fazenda,
    eventoId,
    jpegBase64: 'AAAA',
    tiradaEm: '2026-12-03T12:00:00.000Z',
    latitude: null,
    longitude: null,
    precisaoM: null,
    situacao: codigo === null ? 'aguardando_envio' : 'falhou',
    erro: codigo === null ? null : { codigo, campo: null },
  };
}

type Aparelho = {
  readonly itens?: ReadonlyArray<NovoItem>;
  readonly fotos?: ReadonlyArray<FotoPendente>;
  readonly online?: boolean;
  readonly pacote?: ReturnType<typeof pacoteDoCampoDeTeste>;
  readonly usuario?: UsuarioParaAutorizar;
};

export async function abrirPendencias({ itens = [], fotos = [], ...resto }: Aparelho) {
  const tela = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, ...resto });
  await screen.findByRole('heading', { level: 1, name: 'Pendências de envio' });
  await act(async () => {
    for (const item of itens) await tela.cofre.enfileirar(item);
    for (const foto of fotos) await tela.fotos.cofre.guardar(foto);
  });
  return tela;
}
