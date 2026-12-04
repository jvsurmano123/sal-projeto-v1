import type { DadosDoMapaDaTelaDePastagem, DadosDaTela, Leitura, Relogio } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { mapaBaseOpenStreetMap } from '../../mapa/mapaBaseOpenStreetMap.ts';
import { lerPastosDaFazenda } from './lerPastosDaFazenda.ts';
import { pastosDaTela } from './pastosDaTela.ts';

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export function criarLeitorDoMapa(dependencias: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoMapaDaTelaDePastagem>> => {
    const leitura = await lerPastosDaFazenda(dependencias, fazendaId);
    if (!leitura.ok) return falha(leitura.erro);
    return sucesso({
      origem: 'real',
      conteudo: {
        mapaBase: mapaBaseOpenStreetMap(),
        dadosDe: 'Mapa base do OpenStreetMap',
        avaliacoesDe: 'avaliações de pasto registradas',
        mapaOffline: { baixadoEm: '', tamanho: '' },
        epocaDoSuporte: 'sem avaliação de pasto',
        pastos: pastosDaTela(leitura.valor),
      },
    });
  };
}
