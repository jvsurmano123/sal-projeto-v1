import type { DespesaDoConsultor } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { cadastroDaCarteira, implantacaoDaFazenda } from './implantacaoDoConsultor.ts';
import {
  avisosDaPessoa,
  despesasDoMes,
  perfilDaPessoa,
  resultadosDaBuscaNaCentral,
  type LinhasDasDespesas,
} from './linhasDoConsultor.ts';

function despesa(
  campos: Partial<DespesaDoConsultor> & Pick<DespesaDoConsultor, 'id' | 'categoria'>,
): DespesaDoConsultor {
  return {
    consultorId: 'cons',
    versao: 1,
    dia: '2026-12-02',
    km: null,
    valor: 12.5,
    detalhe: '',
    fotoRef: null,
    visitaId: 'v1',
    situacao: 'lancada',
    motivo: null,
    repassar: true,
    semComprovante: false,
    motivoSemComprovante: null,
    valorPorKm: null,
    motivoDoAjuste: null,
    enviadaEm: null,
    decididaEm: null,
    decididaPor: null,
    partes: [],
    ...campos,
  };
}

function linhas(campos: Partial<LinhasDasDespesas> = {}): LinhasDasDespesas {
  return {
    hoje: '2026-12-03',
    despesas: [],
    partes: [],
    visitas: [],
    fazendas: [],
    clientes: [],
    kmPadrao: null,
    fotosDoOdometro: [],
    envioDoMes: null,
    ...campos,
  };
}

describe('T-108 · despesas do mês lidas do banco', () => {
  const visitas = [
    { id: 'v1', fazenda_id: 'f1', dia: '2026-12-01', km_inicial: 100, km_final: 160, situacao: 'concluida' },
  ];
  const fazendas = [{ id: 'f1', nome: 'Santa Rita', cliente_id: 'c1' }];
  const clientes = [
    { id: 'c1', nome: 'Agropecuária Santa Rita' },
    { id: 'c2', nome: 'Pecuária Aurora' },
  ];
  const despesas = despesasDoMes(
    linhas({
      despesas: [
        despesa({ id: 'd1', categoria: 'pedagio', valor: 12.5, fotoRef: 'despesa/d1/foto.jpg' }),
        despesa({ id: 'd2', categoria: 'hospedagem', situacao: 'anulada', motivo: 'duplicada' }),
        despesa({
          id: 'd3',
          categoria: 'km',
          km: 60,
          valor: 81,
          valorPorKm: 1.35,
          motivoDoAjuste: null,
        }),
      ],
      partes: [
        { id: 'p1', despesa_id: 'd1', cliente_id: 'c1', valor: 6.25, repassar: true },
        { id: 'p2', despesa_id: 'd1', cliente_id: 'c2', valor: 6.25, repassar: false },
      ],
      visitas,
      fazendas,
      clientes,
      kmPadrao: 1.35,
      fotosDoOdometro: [{ visita_id: 'v1', caminho: 'visita/f1/v1/odometro.jpg' }],
    }),
  );

  it('esconde a despesa anulada e liga a despesa à visita e ao cliente', () => {
    const pedagio = despesas.lancamentos.find((lancamento) => lancamento.id === 'd1');
    expect(pedagio?.visita).toBe('Santa Rita · 01/12');
    expect(despesas.lancamentos.some((lancamento) => lancamento.id === 'd2')).toBe(false);
    expect(despesas.visitas[0]).toEqual({
      id: 'v1',
      rotulo: 'Santa Rita · 01/12',
      dia: '2026-12-01',
      clienteId: 'c1',
      cliente: 'Agropecuária Santa Rita',
      km: 60,
      fotoCaminho: 'visita/f1/v1/odometro.jpg',
    });
  });

  it('o km padrão vigente alimenta o valor por km, e não um nulo', () => {
    expect(despesas.valorPorKm).toBe(1.35);
    const km = despesas.lancamentos.find((lancamento) => lancamento.id === 'd3');
    expect(km?.km).toBe(60);
    expect(km?.valorPorKm).toBe(1.35);
    expect(km?.valor).toBe(81);
  });

  it('o rateio chega com o cliente de cada parte e os totais separam repassado de absorvido', () => {
    const pedagio = despesas.lancamentos.find((lancamento) => lancamento.id === 'd1');
    expect(pedagio?.partes.map(({ cliente, repassar }) => [cliente, repassar])).toEqual([
      ['Agropecuária Santa Rita', true],
      ['Pecuária Aurora', false],
    ]);
    expect(despesas.totais).toEqual({
      km: 60,
      valor: 93.5,
      semComprovante: 0,
      repassado: 87.25,
      absorvido: 6.25,
      aprovado: 0,
    });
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
    insumos: [
      { id: 'i1', nome: 'Núcleo recria' },
      { id: 'i2', nome: 'Milho' },
    ],
    ajustesDeEstoque: [
      {
        payload: { insumoId: 'i1', quilosContados: 1250.5, saldoNaContagem: 0, motivo: 'Saldo inicial da implantação' },
      },
      { payload: { insumoId: 'i2', quilosContados: 90, saldoNaContagem: 100, motivo: 'Contagem do depósito' } },
    ],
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

  it('D-313 · lê o saldo inicial de cada insumo só pelo motivo fixo da implantação', () => {
    const implantacao = implantacaoDaFazenda(LINHAS);
    expect(implantacao.insumos).toEqual([
      { id: 'i1', nome: 'Núcleo recria', saldoInicial: 1250.5 },
      { id: 'i2', nome: 'Milho', saldoInicial: null },
    ]);
    expect(implantacao.minimo.find(({ id }) => id === 'estoque')?.feito).toBe('sim');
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
