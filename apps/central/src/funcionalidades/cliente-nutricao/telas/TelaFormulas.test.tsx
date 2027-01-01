import type { DadosDasFormulasDaTelaDeNutricao, SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const duplo = vi.hoisted<{ salvos: Array<Record<string, unknown>>; recusa: string | null }>(() => ({
  salvos: [],
  recusa: null,
}));

vi.mock('../../../plataforma/leitura/formulaDaFazenda', () => ({
  salvarFormula: (pedido: Record<string, unknown>) => {
    duplo.salvos.push(pedido);
    return Promise.resolve(
      duplo.recusa === null ? { ok: true, valor: null } : { ok: false, erro: { codigo: duplo.recusa } },
    );
  },
  publicarFechamento: () => Promise.resolve({ ok: true, valor: null }),
}));

const SUPLEMENTO: SuplementoDaTelaDeNutricao = {
  id: 'suplemento-recria',
  nome: 'Recria 150 g',
  referenciaGramas: 150,
  versao: 3,
  valeDesde: '01/11',
  lotes: ['L01 Garrotes'],
  usadoEmPanPublicado: 'nao',
  ingredientes: [
    { insumoFazendaId: 'insumo-milho', nome: 'Milho moído', origem: 'estoque', kgPorT: 400 },
    { insumoFazendaId: 'insumo-nucleo', nome: 'Núcleo mineral', origem: 'catalogo', kgPorT: 600 },
  ],
  versoes: [{ versao: 3, quando: '01/11', motivo: 'manual', vigente: 'sim' }],
};

const INSUMOS: DadosDasFormulasDaTelaDeNutricao['insumosDaFazenda'] = [
  { id: 'insumo-milho', nome: 'Milho moído', origem: 'estoque' },
  { id: 'insumo-nucleo', nome: 'Núcleo mineral', origem: 'catalogo' },
];
function conteudoDasFormulas(usadoEmPanPublicado: 'sim' | 'nao' = 'nao'): DadosDasFormulasDaTelaDeNutricao {
  return {
    consumoPadraoGramas: 150,
    suplementos: [{ ...SUPLEMENTO, usadoEmPanPublicado }],
    lotesDaFazenda: [
      { id: 'lote-garrotes', nome: 'L01 Garrotes' },
      { id: 'lote-vacas', nome: 'L02 Vacas' },
    ],
    insumosDaFazenda: [...INSUMOS, { id: 'insumo-sal', nome: 'Sal branco', origem: 'estoque' }],
  };
}
const conteudoFazendaNova = (): DadosDasFormulasDaTelaDeNutricao => ({
  consumoPadraoGramas: 150,
  suplementos: [],
  lotesDaFazenda: [{ id: 'lote-modelo', nome: 'L-0001 Pasto 01' }],
  insumosDaFazenda: INSUMOS,
});

async function preencherNovaFormula(nome = 'Recria 150 g') {
  const formulario = await screen.findByRole('form', { name: 'Novo suplemento' });
  fireEvent.change(within(formulario).getByLabelText('Nome do suplemento'), { target: { value: nome } });
  fireEvent.change(within(formulario).getByLabelText('Consumo de referência'), { target: { value: '150' } });
  fireEvent.change(within(formulario).getByLabelText('Lotes que usam'), { target: { value: 'lote-modelo' } });
  return formulario;
}

const adicionarIngrediente = (nome: string, kgPorT: number) => {
  fireEvent.change(screen.getByLabelText('+ Adicionar ingrediente do estoque'), { target: { value: nome } });
  fireEvent.change(screen.getByLabelText(`kg/t de ${nome}`), { target: { value: String(kgPorT) } });
};
function abrirFormulas(conteudo: DadosDasFormulasDaTelaDeNutricao) {
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/formulas', {
    paginaDoCliente: {
      ...paginaDoClienteDeExemplo,
      nutricao: {
        ...paginaDoClienteDeExemplo.nutricao,
        formulas: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo })),
      },
    },
  });
}

describe('T-222 · D-084 · criar suplemento grava a fórmula com os lotes escolhidos', () => {
  it('manda nome, consumo, ingredientes em inclusão e os lotes que usam', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas());

    const formulario = await screen.findByRole('form', { name: 'Novo suplemento' });
    fireEvent.change(within(formulario).getByLabelText('Nome do suplemento'), { target: { value: 'Cria 200 g' } });
    fireEvent.change(within(formulario).getByLabelText('Consumo de referência'), { target: { value: '200' } });
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));

    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    expect(duplo.salvos[0]).toEqual({
      acao: 'criar',
      fazendaId: 'fazenda-exemplo',
      suplemento: { nome: 'Cria 200 g', tipo: 'mineral', consumoReferenciaGramas: 200 },
      ingredientes: [
        { insumoFazendaId: 'insumo-milho', inclusao: 0.4 },
        { insumoFazendaId: 'insumo-nucleo', inclusao: 0.6 },
      ],
      lotes: ['lote-garrotes'],
    });
  });

  it('sem nome não chama a função e explica o que falta', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas());

    const formulario = await screen.findByRole('form', { name: 'Novo suplemento' });
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));

    expect(within(formulario).getByText('Dê um nome ao suplemento.')).toBeTruthy();
    expect(duplo.salvos).toEqual([]);
  });
});
describe('SAA-83 · BLQ-01 · primeira fórmula com insumos do estoque (fazenda nova)', () => {
  it('C1 · monta a 1ª fórmula somando 1.000 kg/t, escolhe lote e cria sem suplemento prévio', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoFazendaNova());
    const formulario = await preencherNovaFormula();
    adicionarIngrediente('Milho moído', 600);
    adicionarIngrediente('Núcleo mineral', 400);
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));
    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    const salvo = duplo.salvos[0];
    expect(salvo).toMatchObject({ acao: 'criar', fazendaId: 'fazenda-exemplo', lotes: ['lote-modelo'] });
    expect(salvo?.['suplemento']).toEqual({ nome: 'Recria 150 g', tipo: 'mineral', consumoReferenciaGramas: 150 });
    expect(salvo?.['ingredientes']).toEqual([
      { insumoFazendaId: 'insumo-milho', inclusao: 0.6 },
      { insumoFazendaId: 'insumo-nucleo', inclusao: 0.4 },
    ]);
  });
  it('C2 · sem ingrediente ou soma diferente de 1.000 kg/t bloqueia com alerta e não chama salvarFormula', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoFazendaNova());
    const formulario = await preencherNovaFormula();
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/pelo menos um ingrediente/i);
    adicionarIngrediente('Milho moído', 600);
    adicionarIngrediente('Núcleo mineral', 300);
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'A fórmula precisa somar 1.000 kg/t (soma atual: 900 kg/t).',
    );
    expect(duplo.salvos).toEqual([]);
  });
  it('C5 · regressão decimal: 512,3 + 487,4 + 0,3 kg/t confere e cria a 1ª fórmula', async () => {
    duplo.salvos = [];
    abrirFormulas({
      ...conteudoFazendaNova(),
      insumosDaFazenda: [...INSUMOS, { id: 'insumo-sal', nome: 'Sal branco', origem: 'estoque' }],
    });
    const formulario = await preencherNovaFormula();
    adicionarIngrediente('Milho moído', 512.3);
    adicionarIngrediente('Núcleo mineral', 487.4);
    adicionarIngrediente('Sal branco', 0.3);
    expect(screen.getByRole('table', { name: 'Ingredientes da fórmula' }).textContent).toContain('✓');
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));
    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
  });
  it('C4 · candidatos incluem insumos ativos fora das fórmulas', async () => {
    abrirFormulas(conteudoDasFormulas());
    expect(await screen.findByRole('option', { name: 'Sal branco' })).toBeTruthy();
  });

  it('SAA-93 · o insumo que só outra fórmula usa não é oferecido nesta', async () => {
    const conteudo = conteudoDasFormulas();
    const outra: SuplementoDaTelaDeNutricao = {
      ...SUPLEMENTO,
      id: 'suplemento-antigo',
      nome: 'Antigo 100 g',
      ingredientes: [{ insumoFazendaId: 'insumo-vacina', nome: 'Vacina', origem: 'estoque', kgPorT: 1000 }],
    };
    abrirFormulas({ ...conteudo, suplementos: [...conteudo.suplementos, outra] });
    expect(await screen.findByRole('option', { name: 'Sal branco' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Vacina' })).toBeNull();
  });
});

describe('SAA-91 · UX de decimais e remoção na primeira fórmula', () => {
  it('C1 · soma decimal inválida aparece em pt-BR no rodapé e no alerta, sem ruído nem arredondamento', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoFazendaNova());
    const formulario = await preencherNovaFormula();
    adicionarIngrediente('Milho moído', 512.3);
    adicionarIngrediente('Núcleo mineral', 487.4);
    const tabela = screen.getByRole('table', { name: 'Ingredientes da fórmula' });
    expect(tabela.textContent).toContain('999,7 kg/t ≠ 1.000 kg/t');
    expect(tabela.textContent).not.toContain('999.7');
    expect(tabela.textContent).not.toContain('999,699999');
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'A fórmula precisa somar 1.000 kg/t (soma atual: 999,7 kg/t).',
    );
    expect(duplo.salvos).toEqual([]);
  });

  it('C2 · campo kg/t aceita decimal com step="any" e sem stepMismatch', async () => {
    abrirFormulas(conteudoFazendaNova());
    await preencherNovaFormula();
    adicionarIngrediente('Milho moído', 512.3);
    const campo = screen.getByLabelText<HTMLInputElement>('kg/t de Milho moído');
    expect(campo.step).toBe('any');
    expect(campo.validity.stepMismatch).toBe(false);
    expect(campo.validity.valid).toBe(true);
  });

  it('C3 · remove linha adicionada por engano, recalcula o total e devolve o insumo ao seletor', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoFazendaNova());
    const formulario = await preencherNovaFormula();
    adicionarIngrediente('Milho moído', 600);
    adicionarIngrediente('Núcleo mineral', 300);
    expect(screen.queryByRole('option', { name: 'Núcleo mineral' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remover Núcleo mineral' }));
    expect(screen.queryByLabelText('kg/t de Núcleo mineral')).toBeNull();
    expect(screen.getByRole('option', { name: 'Núcleo mineral' })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Ingredientes da fórmula' }).textContent).toContain(
      '600 kg/t ≠ 1.000 kg/t',
    );
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));
    expect((await screen.findByRole('alert')).textContent).toContain('soma atual: 600 kg/t');
    expect(duplo.salvos).toEqual([]);
  });
});

describe('T-222 · D-085 · salvar como vN grava a próxima versão da fórmula', () => {
  it('manda a versão esperada e o motivo manual com os ingredientes do painel', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas());

    fireEvent.click(await screen.findByRole('button', { name: 'Salvar como v4' }));

    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    expect(duplo.salvos[0]).toEqual({
      acao: 'versao',
      fazendaId: 'fazenda-exemplo',
      suplementoId: 'suplemento-recria',
      ingredientes: [
        { insumoFazendaId: 'insumo-milho', inclusao: 0.4 },
        { insumoFazendaId: 'insumo-nucleo', inclusao: 0.6 },
      ],
      motivo: 'manual',
      versaoEsperada: 4,
    });
  });
});

describe('T-222 · D-085 · escolher lotes grava os lotes da fórmula', () => {
  it('manda o suplemento e o lote que o consultor escolheu', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas());

    fireEvent.click(await screen.findByRole('button', { name: 'Escolher lotes →' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lotes' }));

    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    expect(duplo.salvos[0]).toEqual({
      acao: 'lotes',
      fazendaId: 'fazenda-exemplo',
      suplementoId: 'suplemento-recria',
      lotes: ['lote-garrotes'],
    });
  });
});

describe('T-222 · excluir suplemento respeita o PAN publicado', () => {
  it('exclui quando nenhum PAN publicado usa o suplemento', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas('nao'));

    fireEvent.click(await screen.findByRole('button', { name: 'Mais ações de Recria 150 g' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir suplemento' }));

    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    expect(duplo.salvos[0]).toEqual({
      acao: 'excluir',
      fazendaId: 'fazenda-exemplo',
      suplementoId: 'suplemento-recria',
    });
  });

  it('bloqueia a exclusão quando um PAN publicado usa o suplemento', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas('sim'));

    fireEvent.click(await screen.findByRole('button', { name: 'Mais ações de Recria 150 g' }));
    const excluir = screen.getByRole('button', { name: 'Excluir suplemento' });

    expect(excluir).toHaveProperty('disabled', true);
    fireEvent.click(excluir);
    expect(duplo.salvos).toEqual([]);
  });
});
