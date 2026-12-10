import type { DespesaDoConsultor } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { cadastroDaCarteira, implantacaoDaFazenda } from './implantacaoDoConsultor.ts';
import { avisosDaPessoa, despesasDoMes, perfilDaPessoa, resultadosDaBusca } from './linhasDoConsultor.ts';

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

describe('T-111 · busca', () => {
  it('mostra a fazenda de cada lote e pasto', () => {
    const resultados = resultadosDaBusca({
      clientes: [],
      fazendas: [{ id: 'f1', nome: 'Santa Rita', cliente_id: 'c1', municipio: null, uf: null }],
      lotes: [{ id: 'l1', nome: 'Garrotes', codigo: 'L-0001', fazenda_id: 'f1' }],
      pastos: [{ id: 'p1', nome: 'Pasto 1', fazenda_id: 'f9' }],
    });
    expect(resultados.map(({ id }) => id)).toEqual(expect.arrayContaining(['f1', 'l1', 'p1']));
    expect(JSON.stringify(resultados)).toContain('fazenda sem acesso');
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

  const LINHAS = {
    fazenda: { id: 'f1', nome: 'Santa Rita', fuso: 'America/Rio_Branco' },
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
      {
        id: 'c1',
        lote_id: 'l1',
        categoria_id: 'k1',
        cabecas: 30,
        era: '2025-03-01',
        era_estimada: false,
        raca_id: 'n1',
      },
      {
        id: 'c2',
        lote_id: 'l1',
        categoria_id: 'k2',
        cabecas: 12,
        era: '2024-10-01',
        era_estimada: true,
        raca_id: null,
      },
    ],
    categorias: [{ id: 'k1', nome: 'Garrote' }],
    racas: [{ id: 'n1', nome: 'Nelore' }],
    cochos: [],
    pessoas: [],
    convitesDeAdmin: [],
    abertura: null,
    agora: '2026-12-10T12:00:00.000Z',
  };

  it('D-312 · lê a composição do lote com era e raça e marca o dono que falta (D-965)', () => {
    const implantacao = implantacaoDaFazenda(LINHAS);
    expect(implantacao.lotes[0]?.composicao).toEqual([
      { id: 'c1', categoria: 'k1', cabecas: 30, era: '2025-03', eraEstimada: false, raca: 'n1' },
      { id: 'c2', categoria: 'k2', cabecas: 12, era: '2024-10', eraEstimada: true, raca: '' },
    ]);
    expect(implantacao.fuso).toBe('America/Rio_Branco');
    expect(implantacao.pastos[0]?.areaHa).toBeNull();
    expect(implantacao.faltas).toEqual(['dono']);
    expect(implantacao.minimo.find(({ id }) => id === 'dono')?.feito).toBe('nao');
    expect(implantacao.minimo.find(({ id }) => id === 'cochos')?.feito).toBe('pulado');
  });

  it('D-965 · convite de admin pendente e no prazo conta como dono convidado; vencido não', () => {
    const convidado = implantacaoDaFazenda({
      ...LINHAS,
      convitesDeAdmin: [{ nome: 'Dono', situacao: 'pendente', expira_em: '2026-12-15T00:00:00.000Z' }],
    });
    expect(convidado.faltas).toEqual([]);
    expect(convidado.donos).toEqual([{ nome: 'Dono', situacao: 'convidado' }]);
    const vencido = implantacaoDaFazenda({
      ...LINHAS,
      convitesDeAdmin: [{ nome: 'Dono', situacao: 'pendente', expira_em: '2026-12-01T00:00:00.000Z' }],
    });
    expect(vencido.faltas).toEqual(['dono']);
  });

  it('lote sem cabeças impede abrir', () => {
    const implantacao = implantacaoDaFazenda({
      ...LINHAS,
      composicoes: [],
      pessoas: [{ nome: 'Dono', papel: 'admin' }],
    });
    expect(implantacao.faltas).toEqual(['lote', 'lote_sem_cabecas']);
  });
});
