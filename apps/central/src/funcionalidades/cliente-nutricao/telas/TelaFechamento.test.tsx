import type {
  CategoriaDoFechamentoDaTelaDeNutricao,
  DadosDoFechamentoDaTelaDeNutricao,
  MesDoFechamentoDaTelaDeNutricao,
} from '@central/aplicacao';
import type { PublicarFechamento } from '@central/contratos';
import { sucesso } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const duplo = vi.hoisted<{ publicacoes: Array<PublicarFechamento> }>(() => ({ publicacoes: [] }));

vi.mock('../../../plataforma/leitura/formulaDaFazenda', () => ({
  salvarFormula: () => Promise.resolve({ ok: true, valor: null }),
  publicarFechamento: (pedido: PublicarFechamento) => {
    duplo.publicacoes.push(pedido);
    return Promise.resolve({ ok: true, valor: null });
  },
}));

type MesEscolhido = { readonly ano: number; readonly mes: number };

const MESES: ReadonlyArray<MesDoFechamentoDaTelaDeNutricao> = [
  { ano: 2026, mes: 10, rotulo: 'out 2026', situacao: 'entregue' },
  { ano: 2026, mes: 11, rotulo: 'nov 2026', situacao: 'rascunho' },
  { ano: 2026, mes: 12, rotulo: 'dez 2026', situacao: 'em_curso' },
];

const NOME_DO_MES: Readonly<Record<number, string>> = { 10: 'outubro', 11: 'novembro', 12: 'dezembro' };

const GARROTE: CategoriaDoFechamentoDaTelaDeNutricao = {
  id: 'garrote',
  nome: 'Garrote',
  suplemento: 'Recria 150 g',
  suplementoId: 'suplemento-recria',
  cabecas: 300,
  alvoGramas: 150,
  realGramas: 158,
  toleranciaPct: 20,
  custoRealCabDia: 0.35,
  custoPlanejadoCabDia: 0.28,
  origemDoCusto: 'real',
  situacao: 'ok',
  lotes: [{ id: 'L01', nome: 'Garrotes', cabecas: 300, cocho: 'cocho do lote', realGramas: 158, alvoGramas: 150 }],
};

const VACAS: CategoriaDoFechamentoDaTelaDeNutricao = {
  id: 'vaca',
  nome: 'Vaca com cria',
  suplemento: 'Mineral 80',
  suplementoId: 'suplemento-mineral',
  cabecas: 120,
  alvoGramas: 120,
  realGramas: 96,
  toleranciaPct: 20,
  custoRealCabDia: 0.21,
  custoPlanejadoCabDia: 0.2,
  origemDoCusto: 'estimado',
  situacao: 'warning',
  lotes: [],
};

function documentoDoMes(alvo: MesEscolhido) {
  return {
    nome: `Fechamento de consumo · ${NOME_DO_MES[alvo.mes] ?? ''} ${String(alvo.ano)}`,
    versaoNova: 1,
    vigenteDesde: '—',
    consequencia: 'O fechamento fica registrado com os dados até o último dia do mês.',
    impacto: [],
    oQueMudou: 'Todas as categorias dentro da tolerância.',
    gestor: '—',
    consultorMarcado: 'nao' as const,
    consultora: 'Renata Alves',
    emitidoEm: '—',
    linkDeEntrega: '—',
    validadeDoLinkDias: 30,
    comentarioInicial: '',
    versoes: [],
  };
}

function conteudoDoMes(
  alvo: MesEscolhido,
  ajustes: Partial<DadosDoFechamentoDaTelaDeNutricao> = {},
): DadosDoFechamentoDaTelaDeNutricao {
  return {
    podeVerReais: 'sim',
    mes: `${NOME_DO_MES[alvo.mes] ?? ''} ${String(alvo.ano)}`,
    mesDoFechamento: alvo,
    dadosAte: '30/11',
    prazoDeEntrega: '10/11',
    diasDoMes: 30,
    distribuidoKg: 1200,
    sacos: 40,
    lancamentosAtrasados: 0,
    completo: 'sim',
    situacaoDoTotal: 'warning',
    origemDoCustoDoTotal: 'estimado',
    meses: MESES,
    categorias: [GARROTE, VACAS],
    sugestao: null,
    documento: documentoDoMes(alvo),
    ...ajustes,
  };
}

type LeitorDoMes = (fazendaId: string, mes?: MesEscolhido) => ReturnType<typeof leituraDoMes>;

function leituraDoMes(conteudo: DadosDoFechamentoDaTelaDeNutricao) {
  return Promise.resolve(sucesso({ origem: 'real' as const, conteudo }));
}

function abrirFechamento(ler: LeitorDoMes) {
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/fechamento-de-consumo', {
    paginaDoCliente: {
      ...paginaDoClienteDeExemplo,
      nutricao: {
        ...paginaDoClienteDeExemplo.nutricao,
        fechamento: ler,
      },
    },
  });
}

function linhaDaTabela(tabela: HTMLElement, texto: string) {
  const linha = within(tabela)
    .getAllByRole('row')
    .find((candidata) => candidata.textContent.includes(texto));
  if (linha === undefined) throw new Error(`linha com "${texto}" não encontrada`);
  return linha;
}

describe('T-221 · D-1017 · o consultor escolhe o mês e o leitor lê o mês escolhido', () => {
  it('sem mês na URL lê o mês corrente e troca a leitura ao escolher outro mês', async () => {
    const chamadas: Array<MesEscolhido | undefined> = [];
    abrirFechamento((_fazendaId, mes) => {
      chamadas.push(mes);
      return leituraDoMes(conteudoDoMes(mes ?? { ano: 2026, mes: 11 }));
    });

    expect(await screen.findByText('Fechamento · novembro 2026')).toBeTruthy();
    expect(chamadas[0]).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: 'out 2026 · ✓ entregue' }));

    expect(await screen.findByText('Fechamento · outubro 2026')).toBeTruthy();
    expect(chamadas).toContainEqual({ ano: 2026, mes: 10 });
  });

  it('o mês em curso fica desabilitado para não publicar o futuro', async () => {
    abrirFechamento((_fazendaId, mes) => leituraDoMes(conteudoDoMes(mes ?? { ano: 2026, mes: 11 })));

    const emCurso = await screen.findByRole('button', { name: 'dez 2026 · em curso' });
    expect(emCurso).toHaveProperty('disabled', true);
  });
});

describe('T-221 · D-966 · custo real e estimado por categoria e no total', () => {
  it('marca o custo real onde a compra foi lançada e estimado onde veio da tabela', async () => {
    abrirFechamento(() => leituraDoMes(conteudoDoMes({ ano: 2026, mes: 11 })));

    const tabela = await screen.findByRole('table', { name: 'Fechamento por categoria' });
    expect(within(linhaDaTabela(tabela, 'Recria 150 g')).getByText('real')).toBeTruthy();
    expect(within(linhaDaTabela(tabela, 'Mineral 80')).getByText('estimado')).toBeTruthy();
  });

  it('o total fica estimado quando qualquer parcela é estimada', async () => {
    abrirFechamento(() => leituraDoMes(conteudoDoMes({ ano: 2026, mes: 11 })));

    const tabela = await screen.findByRole('table', { name: 'Fechamento por categoria' });
    expect(within(linhaDaTabela(tabela, 'Total da fazenda')).getByText('estimado')).toBeTruthy();
  });

  it('o card de custo mostra o selo e o caminho para lançar a compra', async () => {
    abrirFechamento(() => leituraDoMes(conteudoDoMes({ ano: 2026, mes: 11 })));

    expect(await screen.findByText('custo estimado')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Lançar compra ›' }).getAttribute('href')).toBe(
      '/fazendas/fazenda-exemplo/saldos',
    );
  });
});

describe('T-221 · D-877 · fechamento incompleto marca o número com ≈', () => {
  it('quando falta lançamento, o real leva ≈ e o selo tracejado com os dias que faltam', async () => {
    abrirFechamento(() =>
      leituraDoMes(conteudoDoMes({ ano: 2026, mes: 11 }, { completo: 'nao', lancamentosAtrasados: 4 })),
    );

    expect(await screen.findByText('Fechamento · novembro 2026')).toBeTruthy();
    expect(screen.getAllByText('≈').length).toBeGreaterThan(0);
    expect(screen.getAllByTitle('Faltam 4 dias de lançamento · Ver lançamentos ›').length).toBeGreaterThan(0);
  });
});

describe('T-221 · D-307 · entregar o fechamento publica o conteúdo do mês', () => {
  it('publica o mês escolhido com o comentário e as categorias sem o id do suplemento', async () => {
    duplo.publicacoes = [];
    abrirFechamento(() => leituraDoMes(conteudoDoMes({ ano: 2026, mes: 11 })));

    fireEvent.change(await screen.findByLabelText('Comentário da consultora (vai no PDF)'), {
      target: { value: 'Tudo certo neste mês.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Entregar fechamento' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Publicar v1' }));

    await waitFor(() => {
      expect(duplo.publicacoes).toHaveLength(1);
    });
    const pedido = duplo.publicacoes[0];
    if (pedido === undefined) throw new Error('o fechamento não foi publicado');
    expect(pedido.ano).toBe(2026);
    expect(pedido.mes).toBe(11);
    expect(pedido.comentario).toBe('Tudo certo neste mês.');
    expect(pedido.conteudo.completo).toBe('sim');
    expect(pedido.conteudo.origemDoCustoDoTotal).toBe('estimado');
    expect(pedido.conteudo.categorias.map((categoria) => categoria.id)).toEqual(['garrote', 'vaca']);
    expect(pedido.conteudo.categorias[1]?.origemDoCusto).toBe('estimado');
    expect(pedido.conteudo.categorias[0]).not.toHaveProperty('suplementoId');
  });

  it('recalcular lê o mês de novo', async () => {
    let leituras = 0;
    abrirFechamento(() => {
      leituras += 1;
      return leituraDoMes(conteudoDoMes({ ano: 2026, mes: 11 }));
    });

    expect(await screen.findByText('Fechamento · novembro 2026')).toBeTruthy();
    expect(leituras).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Recalcular' }));

    await waitFor(() => {
      expect(leituras).toBe(2);
    });
  });
});
