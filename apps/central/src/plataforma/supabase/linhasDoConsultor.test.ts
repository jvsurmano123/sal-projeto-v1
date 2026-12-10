import type { DespesaDoConsultor } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { cadastroDaCarteira, implantacaoDaFazenda } from './implantacaoDoConsultor.ts';
import { avisosDaPessoa, despesasDoMes, perfilDaPessoa, resultadosDaBuscaNaCentral } from './linhasDoConsultor.ts';

const DESPESA: DespesaDoConsultor = {
  id: 'd1',
  consultorId: 'cons',
  versao: 1,
  dia: '2026-12-02',
  categoria: 'pedagio',
  km: null,
  valor: 12.5,
  detalhe: '',
  fotoRef: null,
  visitaId: 'v1',
  situacao: 'lancada',
  motivo: '',
};

describe('T-108 · despesas do mês lidas do banco', () => {
  const despesas = despesasDoMes({
    hoje: '2026-12-03',
    despesas: [DESPESA, { ...DESPESA, id: 'd2', situacao: 'anulada' }],
    visitas: [{ id: 'v1', fazenda_id: 'f1', dia: '2026-12-01', km_inicial: 100, km_final: 160, situacao: 'concluida' }],
    fazendas: [{ id: 'f1', nome: 'Santa Rita' }],
  });

  it('esconde a despesa anulada e liga a despesa à visita', () => {
    const pedagio = despesas.lancamentos.find((lancamento) => lancamento.id === 'd1');
    expect(pedagio?.visita).toBe('Santa Rita · 01/12');
    expect(despesas.lancamentos.some((lancamento) => lancamento.id === 'd2')).toBe(false);
  });

  it('km do odômetro entra sem valor, porque não há valor por km definido', () => {
    const km = despesas.lancamentos.find((lancamento) => lancamento.tipo === 'Km (odômetro)');
    expect(km?.km).toBe(60);
    expect(km?.valor).toBeNull();
    expect(despesas.valorPorKm).toBeNull();
    expect(despesas.origem).toBe('banco');
  });
});

describe('T-112 · avisos e perfil', () => {
  it('aviso lido no banco chega marcado como lido e gravidade desconhecida vira informativo', () => {
    const { avisos } = avisosDaPessoa([
      { id: 'a1', gravidade: 'estranha', titulo: 'T', texto: 'x', criado_em: '2026-12-03T12:00:00Z', lida_em: null },
      { id: 'a2', gravidade: 'danger', titulo: 'T', texto: 'x', criado_em: '2026-12-03T12:00:00Z', lida_em: 'x' },
    ]);
    expect(avisos.map(({ gravidade, lida }) => [gravidade, lida])).toEqual([
      ['info', 'nao'],
      ['danger', 'sim'],
    ]);
  });

  it('perfil sem base de pendências não inventa número', () => {
    expect(perfilDaPessoa('Renata Lima', ['consultor']).pendentes).toBeNull();
  });
});

describe('T-111 · busca no servidor', () => {
  it('leva a fazenda de cada resultado para abrir a página dela, e o subtítulo vira o contexto', () => {
    const resultados = resultadosDaBuscaNaCentral([
      {
        tipo: 'lote',
        id: 'l1',
        titulo: 'Lote Garrotes',
        subtitulo: 'Santa Rita · L-0001',
        fazendaId: 'f1',
        clienteId: 'c1',
        total: 2,
      },
      {
        tipo: 'cliente',
        id: 'c2',
        titulo: 'Rita',
        subtitulo: 'Cliente · 0 fazenda(s)',
        fazendaId: null,
        clienteId: 'c2',
        total: 2,
      },
    ]);
    expect(resultados).toEqual([
      { id: 'l1', tipo: 'lote', titulo: 'Lote Garrotes', contexto: 'Santa Rita · L-0001', fazendaId: 'f1' },
      { id: 'c2', tipo: 'cliente', titulo: 'Rita', contexto: 'Cliente · 0 fazenda(s)', fazendaId: null },
    ]);
  });
});

describe('T-120 · T-121 · cadastro e implantação', () => {
  it('cliente sem documento não entra na lista de documentos já cadastrados', () => {
    const cadastro = cadastroDaCarteira([
      { nome: 'A', cpf_cnpj: null },
      { nome: 'B', cpf_cnpj: '12345678901' },
    ]);
    expect(cadastro.jaCadastrados).toEqual([{ documento: '12345678901', cliente: 'B', consultor: 'da sua carteira' }]);
  });

  it('soma as cabeças do lote e marca o que falta no mínimo para abrir', () => {
    const implantacao = implantacaoDaFazenda({
      fazenda: { id: 'f1', nome: 'Santa Rita' },
      retiros: [{ id: 'r1', nome: 'Sede' }],
      pastos: [
        {
          id: 'p1',
          nome: 'Pasto 1',
          retiro_id: 'r1',
          area_oficial_ha: null,
          area_calculada_ha: null,
          vale_a_calculada: false,
        },
      ],
      lotes: [{ id: 'l1', nome: 'Garrotes', local_id: 'p1' }],
      composicoes: [
        { lote_id: 'l1', categoria_id: 'c1', cabecas: 30 },
        { lote_id: 'l1', categoria_id: 'c1', cabecas: 12 },
      ],
      categorias: [{ id: 'c1', nome: 'Garrote' }],
      pessoas: [],
    });
    expect(implantacao.lotes[0]?.cabecas).toBe(42);
    expect(implantacao.pastos[0]?.areaHa).toBeNull();
    expect(implantacao.minimo.find(({ id }) => id === 'usuarios')?.feito).toBe('nao');
  });
});
