import type { DadosDoMapaDaTelaDePastagem, DadosDaTela, Leitura, Relogio } from '@central/aplicacao';
import {
  calendarioDasEpocas,
  criarDiaDaFazenda,
  diasDeSafraMaisUsados,
  epocaDoDia,
  falha,
  sucesso,
  type Dias,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { mapaBaseNeutro } from '../../mapa/mapaBaseNeutro.ts';
import { lerPastosDaFazenda, type LeituraDaPastagem } from './lerPastosDaFazenda.ts';
import { pastosDaTela } from './pastosDaTela.ts';

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function diasDeSafraDosPastos(leitura: LeituraDaPastagem): ReadonlyArray<Dias> {
  return leitura.pastos.flatMap((linha) =>
    linha.pasto_parametro.flatMap((parametro) => {
      const codigo = parametro.forrageira?.codigo;
      const forrageira = codigo === undefined ? undefined : leitura.padroes.forrageiras.parametros.get(codigo);
      return forrageira === undefined ? [] : [forrageira.diasDeSafra];
    }),
  );
}

function epocaDoSuporte(leitura: LeituraDaPastagem): string {
  const dia = criarDiaDaFazenda(leitura.hojeIso);
  const diasDeSafra = diasDeSafraMaisUsados(diasDeSafraDosPastos(leitura));
  if (!dia.ok || diasDeSafra === undefined) return 'sem base · nenhum pasto com forrageira';
  const { mesDeInicioDasAguas } = leitura.padroes.parametrosDeManejo.manejo;
  const epoca = epocaDoDia({ dia: dia.valor, mesDeInicioDasAguas, diasDeSafra });
  if (!epoca.ok) return 'sem base · calendário do manejo inválido';
  const calendario = calendarioDasEpocas({
    ano: Number(leitura.hojeIso.slice(0, 4)),
    mesDeInicioDasAguas,
    diasDeSafra,
  });
  const meses = calendario.ok
    ? calendario.valor.epocas[epoca.valor].meses.map((mes) => MESES_CURTOS[mes - 1] ?? '')
    : [];
  const nome = epoca.valor === 'aguas' ? 'águas' : 'seca';
  return meses.length === 0 ? `Suporte das ${nome}` : `Suporte das ${nome} · ${meses.join(', ')}`;
}

function mapaOffline(pastos: DadosDoMapaDaTelaDePastagem['pastos']) {
  const desenhados = pastos.filter((pasto) => pasto.poligono.length >= 3);
  const hectares = pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  return {
    baixadoEm: desenhados.length === 0 ? 'sem área desenhada' : `${String(desenhados.length)} pastos desenhados`,
    tamanho: `${hectares.toLocaleString('pt-BR')} ha`,
  };
}

export function criarLeitorDoMapa(dependencias: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoMapaDaTelaDePastagem>> => {
    const leitura = await lerPastosDaFazenda(dependencias, fazendaId);
    if (!leitura.ok) return falha(leitura.erro);
    const pastos = pastosDaTela(leitura.valor);
    return sucesso({
      origem: 'real',
      conteudo: {
        mapaBase: mapaBaseNeutro(),
        dadosDe: `Leitura do mapa de ${new Date(leitura.valor.hojeIso).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`,
        avaliacoesDe: `${String(leitura.valor.avaliacoes.length)} avaliações de pasto registradas`,
        mapaOffline: mapaOffline(pastos),
        epocaDoSuporte: epocaDoSuporte(leitura.valor),
        pastos,
      },
    });
  };
}
