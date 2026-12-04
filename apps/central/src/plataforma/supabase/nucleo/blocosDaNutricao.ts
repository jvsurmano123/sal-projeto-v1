import type { BlocoDaTelaDeVisao, NumeroDoBlocoDaTelaDeVisao, TomDaTelaDeVisao } from '@central/aplicacao';
import type { LeituraDoPbc } from './pbcDaFazenda.ts';
import { formatar, numero } from './blocosDoPbc.ts';

const TOLERANCIA_DE_CONSUMO = 10;

function tomDoConsumo(real: number, alvo: number): TomDaTelaDeVisao {
  if (alvo === 0) return 'estimado';
  const desvio = Math.abs(((real - alvo) / alvo) * 100);
  if (desvio <= TOLERANCIA_DE_CONSUMO) return 'ok';
  if (desvio <= TOLERANCIA_DE_CONSUMO * 2) return 'warning';
  return 'danger';
}

function numeroDoCusto(leitura: LeituraDoPbc): NumeroDoBlocoDaTelaDeVisao {
  const distribuido = numero({
    id: 'suplemento-distribuido',
    rotulo: 'Suplemento distribuído',
    valor: formatar(leitura.suplementoKg / 1000, 1),
    unidade: 't no período',
    detalhe: 'custo em R$: só dono e gerente',
    tom: 'neutro',
    abreDetalhe: 'nao',
    destaque: 'nao',
    emReais: 'nao',
  });
  if (leitura.custo === null) {
    return numero({
      id: 'custo',
      rotulo: 'Custo real',
      valor: 'sem base',
      unidade: null,
      detalhe: 'sem custo de suplemento publicado',
      tom: 'estimado',
      emReais: 'sim',
      semReais: distribuido,
    });
  }
  return numero({
    id: 'custo',
    rotulo: 'Custo real',
    valor: formatar(leitura.custo.real, 2),
    unidade: 'R$/cab/dia',
    detalhe: `planejado ${formatar(leitura.custo.planejado, 2)} · ${formatar(leitura.custo.total, 0)} no período`,
    tom: 'estimado',
    emReais: 'sim',
    semReais: distribuido,
  });
}

export function blocoDaNutricao(leitura: LeituraDoPbc): BlocoDaTelaDeVisao {
  const { consumo } = leitura;
  return {
    id: 'nutricao-e-insumos',
    titulo: '3 · Nutrição e insumos',
    abrirRotulo: 'Abrir Nutrição →',
    abrirDestino: 'pan',
    numeros: [
      numero({
        id: 'consumo',
        rotulo: 'Consumo × PAN',
        valor: consumo === null ? 'sem base' : formatar(consumo.real, 0),
        unidade: consumo === null ? null : 'g/cab/dia',
        detalhe:
          consumo === null
            ? 'Nenhuma distribuição nos últimos 30 dias'
            : `alvo ${formatar(consumo.alvo, 0)} · ${formatar(((consumo.real - consumo.alvo) / Math.max(consumo.alvo, 1)) * 100, 0)}%`,
        tom: consumo === null ? 'estimado' : tomDoConsumo(consumo.real, consumo.alvo),
        destaque: 'sim',
      }),
      numeroDoCusto(leitura),
      numero({
        id: 'demanda',
        rotulo: 'Demanda da semana',
        valor: leitura.demandaDaSemanaKg === null ? 'sem base' : formatar(leitura.demandaDaSemanaKg, 0),
        unidade: leitura.demandaDaSemanaKg === null ? null : 'kg',
        detalhe: leitura.demandaDaSemanaKg === null ? 'PAN vigente sem consumo por categoria' : 'pelo PAN vigente',
      }),
    ],
    grafico: null,
    lista: null,
  };
}

export function blocoDaProducao(leitura: LeituraDoPbc): BlocoDaTelaDeVisao {
  return {
    id: 'producao-e-metas',
    titulo: '4 · Produção e metas',
    abrirRotulo: 'Abrir Planos →',
    abrirDestino: 'plano-tatico',
    numeros: [
      numero({
        id: 'abates',
        rotulo: 'Abates no período',
        valor: formatar(leitura.abates, 0),
        unidade: 'cab',
        detalhe: 'plano tático sem base pública',
        tom: leitura.abates > 0 ? 'ok' : 'estimado',
        destaque: 'sim',
      }),
      numero({
        id: 'arrobas',
        rotulo: 'Arrobas vendidas',
        valor: formatar(leitura.arrobas, 0),
        unidade: '@',
        detalhe: 'peso de carcaça informado no abate',
        tom: 'neutro',
      }),
      numero({
        id: 'acoes',
        rotulo: 'Ações abertas',
        valor: String(leitura.acoes.abertas),
        unidade: `${String(leitura.acoes.vencidas)} vencidas`,
        detalhe: 'Ver ações →',
        tom: leitura.acoes.vencidas > 0 ? 'danger' : 'neutro',
      }),
    ],
    grafico: null,
    lista:
      leitura.metas.length === 0
        ? null
        : { titulo: 'Metas do ano · núcleo Máxima', linhas: leitura.metas.map((meta) => ({ ...meta, destino: null })) },
  };
}
