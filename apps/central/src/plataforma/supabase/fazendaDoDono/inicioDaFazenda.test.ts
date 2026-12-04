import { describe, expect, it } from 'vitest';
import type { DadosDoPbcDaTelaDeVisao } from '@central/aplicacao';
import { montarInicio, type LidoDoInicio } from './inicioDaFazenda.ts';

const PBC: DadosDoPbcDaTelaDeVisao = {
  fazenda: 'Serra Dourada',
  consultora: 'Renata',
  cliente: 'Agropecuária',
  clima: 'seca',
  periodo: '2026',
  indiceDeExecucao: { valor: 80, escala: 100, palavra: 'bom', tom: 'ok', composicao: '' },
  antesEDepois: { linhaDeBase: '2025', itens: [] },
  blocos: [
    {
      id: 'rebanho',
      titulo: 'Rebanho',
      abrirRotulo: 'Abrir',
      abrirDestino: 'lotes',
      numeros: [
        {
          id: 'cabecas',
          rotulo: 'Cabeças',
          valor: '1.200',
          unidade: 'cab',
          detalhe: '3 lotes',
          tom: 'ok',
          abreDetalhe: 'nao',
          destaque: 'sim',
          emReais: 'nao',
          semReais: null,
        },
      ],
      grafico: null,
      lista: null,
    },
  ],
  notas: [],
  visoesInternas: [],
  entregasRecebidas: [],
  detalheDaLotacao: {
    sobretitulo: '',
    titulo: '',
    trilha: [],
    linhas: [],
    total: { rotulo: '', uaHa: '', nota: '' },
    historico: '',
  },
};

const LIDO: LidoDoInicio = {
  hojeIso: '2026-12-04',
  pbc: PBC,
  entregas: [
    {
      id: 'e1',
      titulo: 'PAN 2026',
      tipo: 'PAN',
      periodo: '2026',
      autora: 'Renata',
      detalhe: 'v2',
      versao: 2,
      vigente: 'sim',
      nova: 'sim',
      lidaEm: null,
      arquivo: 'x',
      resumo: 'x',
      comentario: 'x',
      numeros: [],
    },
  ],
  acoes: [
    { prazo: '2026-12-01', situacao: 'aberta' },
    { prazo: '2026-12-10', situacao: 'aberta' },
    { prazo: '2026-11-01', situacao: 'feita' },
  ],
  aprovacoesPendentes: 2,
  visita: { relatorio: 'Ajustar a seca.', consultor: 'Renata', dia: '2026-12-01' },
};

describe('T-400 · início da fazenda lido do banco', () => {
  it('conta aprovações, ações e entregas reais', () => {
    const inicio = montarInicio(LIDO);
    expect(inicio.aprovacoesPendentes).toBe(2);
    expect(inicio.acoesAbertas).toBe(2);
    expect(inicio.acoesVencidas).toBe(1);
    expect(inicio.entregaNova).toBe('PAN 2026');
    expect(inicio.entregas).toEqual([{ id: 'e1', titulo: 'PAN 2026', estado: 'Nova' }]);
    expect(inicio.comentario).toEqual({ texto: 'Ajustar a seca.', autor: 'Renata', quando: '2026-12-01' });
  });

  it('usa os números do PBC como indicadores e não inventa clima nem cotação', () => {
    const inicio = montarInicio(LIDO);
    expect(inicio.indicadores).toEqual([
      expect.objectContaining({ id: 'cabecas', rotulo: 'Cabeças', valor: '1.200', situacao: 'ok', trecho: 'lotes' }),
    ]);
    expect(inicio.chuvaDiaria).toEqual([]);
    expect(inicio.cotacoes).toEqual([]);
  });

  it('sem PBC, sem entrega e sem visita mostra o vazio real', () => {
    const inicio = montarInicio({ ...LIDO, pbc: null, entregas: [], visita: null });
    expect(inicio.indicadores).toEqual([]);
    expect(inicio.entregaNova).toBe('Nenhuma entrega nova');
    expect(inicio.entregas).toEqual([]);
    expect(inicio.comentario.texto).toBe('Nenhum comentário recente da consultoria.');
  });
});
