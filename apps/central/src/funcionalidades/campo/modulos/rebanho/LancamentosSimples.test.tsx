import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import {
  BASE,
  botao,
  clicar,
  esperarTela,
  filaDoAparelho,
  I,
  preencher,
  renderizarNoCampo,
} from './auxiliaresDoRebanhoTeste.tsx';

describe('T-541 · nascimento', () => {
  it('bloqueia o botão até escolher o lote e informar a quantidade', async () => {
    await renderizarNoCampo({ caminho: `${BASE}/nascimento`, perfil: 'vaqueiro' });
    await esperarTela('Nascimento');
    expect(botao('Escolha o lote das mães')).toBeTruthy();
    preencher('Lote das mães', I.loteVacas);
    expect(botao('Informe a quantidade')).toBeTruthy();
  });

  it('grava um item na fila com as linhas de raça, sexo e quantidade', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/nascimento`, perfil: 'vaqueiro' });
    await esperarTela('Nascimento');
    preencher('Lote das mães', I.loteVacas);
    preencher('Raça da linha 1', I.nelore);
    fireEvent.click(screen.getByRole('button', { name: 'Fêmea' }));
    preencher('Quantidade da linha 1', '6');
    clicar('Salvar · 6 bezerros');
    expect(await screen.findByText('Salvo no aparelho')).toBeTruthy();
    const fila = await filaDoAparelho(cofre);
    expect(fila).toHaveLength(1);
    expect(fila[0]?.lancamento.tipo).toBe('nascimento');
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteVacas,
      linhas: [{ sexo: 'femea', racaId: I.nelore, racaFazendaId: null, cabecas: 6 }],
      observacao: null,
    });
  });

  it('o nascimento pode ser de um dia passado: o dia escolhido vai no lançamento e o futuro não vale', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/nascimento`, perfil: 'vaqueiro' });
    await esperarTela('Nascimento');
    const dia = screen.getByLabelText(/^Dia do nascimento:/);
    expect(dia.getAttribute('max')).toBe(HOJE_NO_CAMPO);
    fireEvent.change(dia, { target: { value: '2099-01-01' } });
    expect(screen.getByLabelText(/^Dia do nascimento:/).getAttribute('value')).toBe(HOJE_NO_CAMPO);
    fireEvent.change(dia, { target: { value: '2026-12-01' } });
    preencher('Lote das mães', I.loteVacas);
    preencher('Raça da linha 1', I.nelore);
    fireEvent.click(screen.getByRole('button', { name: 'Fêmea' }));
    preencher('Quantidade da linha 1', '1');
    clicar('Salvar · 1 bezerro');
    expect(await screen.findByText('Salvo no aparelho')).toBeTruthy();
    expect((await filaDoAparelho(cofre))[0]?.lancamento.diaFato).toBe('2026-12-01');
  });
});

describe('T-542 · morte', () => {
  it('grava a morte com a causa da lista', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/morte`, perfil: 'vaqueiro' });
    await esperarTela('Morte');
    preencher('Lote', I.loteGarrotes);
    preencher('Linha da composição', I.linhaGarrotes);
    preencher('Quantas cabeças?', '2');
    fireEvent.click(screen.getByRole('radio', { name: 'Raiva' }));
    clicar('Salvar morte');
    await screen.findByText('Salvo no aparelho');
    const fila = await filaDoAparelho(cofre);
    expect(fila).toHaveLength(1);
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteGarrotes,
      composicaoId: I.linhaGarrotes,
      cabecas: 2,
      causaId: I.raiva,
      descricao: null,
      observacao: null,
    });
  });

  it('bloqueia a morte acima das cabeças da linha e mostra o erro', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/morte`, perfil: 'vaqueiro' });
    await esperarTela('Morte');
    preencher('Lote', I.loteGarrotes);
    preencher('Linha da composição', I.linhaGarrotes);
    preencher('Quantas cabeças?', '101');
    fireEvent.click(screen.getByRole('radio', { name: 'Raiva' }));
    expect(botao('Quantidade acima do lote')).toBeTruthy();
    expect(screen.getByText('Passa dos 100 animais da linha. Confira o número.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quantidade acima do lote' }));
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(0);
  });

  it('causa que exige descrição pede o texto antes de liberar o botão', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/morte`, perfil: 'vaqueiro' });
    await esperarTela('Morte');
    preencher('Lote', I.loteGarrotes);
    preencher('Linha da composição', I.linhaGarrotes);
    preencher('Quantas cabeças?', '1');
    fireEvent.click(screen.getByRole('radio', { name: 'Outra (descrever)' }));
    expect(botao('Descreva a causa')).toBeTruthy();
    preencher('Descreva a causa', 'Picada de cobra');
    clicar('Salvar morte');
    await screen.findByText('Salvo no aparelho');
    const fila = await filaDoAparelho(cofre);
    expect(fila[0]?.lancamento.payload).toMatchObject({ causaId: I.outraCausa, descricao: 'Picada de cobra' });
  });
});

describe('T-544 · pesagem', () => {
  it('linha em branco fica sem pesagem e só a linha pesada vai para a fila', async () => {
    const base = pacoteDoCampoDeTeste({ versoes: {} });
    const [vacas, ...resto] = base.lotes;
    const linhaVacas = vacas?.composicao[0];
    if (vacas === undefined || linhaVacas === undefined) throw new Error('lotes de teste');
    const segunda = {
      ...linhaVacas,
      id: '00000000-0000-4000-8006-000000000099',
      categoriaId: I.bezerra,
      sexo: 'femea' as const,
      cabecas: 72,
    };
    const pacote = { ...base, lotes: [{ ...vacas, composicao: [linhaVacas, segunda] }, ...resto] };
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/pesagem`, perfil: 'vaqueiro', pacote });
    await esperarTela('Pesagem');
    preencher('Lote', I.loteVacas);
    expect(screen.getAllByText(/cab · sem pesagem/).length).toBe(2);
    expect(botao('Informe o peso de ao menos uma linha')).toBeTruthy();
    preencher('Peso médio · Vaca com cria Nelore', '436,5');
    expect(botao('Informe quantos animais pesou')).toBeTruthy();
    preencher('Quantos animais pesou? (amostra)', '60');
    clicar('Salvar pesagem');
    await screen.findByText('Salvo no aparelho');
    const fila = await filaDoAparelho(cofre);
    expect(fila).toHaveLength(1);
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteVacas,
      linhas: [{ composicaoId: I.linhaVacas, pesoMedioKg: 436.5, animaisPesados: 60 }],
    });
  });
});

describe('T-546 · desmama e mudança de categoria', () => {
  it('aplica a sugestão por idade e grava a mudança de categoria', async () => {
    const base = pacoteDoCampoDeTeste({ versoes: {} });
    const [vacas, garrotes, ...resto] = base.lotes;
    if (vacas === undefined || garrotes === undefined) throw new Error('lotes de teste');
    const velhos = garrotes.composicao.map((linha) => ({ ...linha, era: '2024-10-01' }));
    const pacote = { ...base, lotes: [vacas, { ...garrotes, composicao: velhos }, ...resto] };
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/desmama`, perfil: 'vaqueiro', pacote });
    await esperarTela('Desmama e categoria');
    expect(screen.getByText('100 garrote do Garrotes')).toBeTruthy();
    expect(screen.getByText('passam a boi magro · 26 meses')).toBeTruthy();
    clicar('Aplicar em Garrotes');
    clicar('Salvar · 100 cab');
    await screen.findByText('Salvo no aparelho');
    const fila = await filaDoAparelho(cofre);
    expect(fila).toHaveLength(1);
    expect(fila[0]?.lancamento.tipo).toBe('mudanca_categoria');
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteGarrotes,
      linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100, categoriaParaId: I.boiMagro }],
    });
  });

  it('desmama manda o lote de destino e a categoria nova', async () => {
    const base = pacoteDoCampoDeTeste({ versoes: {} });
    const [vacas, garrotes, ...resto] = base.lotes;
    const linhaBezerro = garrotes?.composicao[0];
    if (vacas === undefined || garrotes === undefined || linhaBezerro === undefined) throw new Error('lotes de teste');
    const bezerros = { ...garrotes, composicao: [{ ...linhaBezerro, categoriaId: I.bezerro, era: '2026-05-01' }] };
    const pacote = { ...base, lotes: [vacas, bezerros, ...resto] };
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/desmama`, perfil: 'vaqueiro', pacote });
    await esperarTela('Desmama e categoria');
    fireEvent.click(screen.getByRole('radio', { name: 'Desmama' }));
    preencher('Lote', I.loteGarrotes);
    preencher('Linha do lote', I.linhaGarrotes);
    preencher('Quantos mudam', '40');
    preencher('Categoria nova', I.garrote);
    preencher('Para qual lote vão?', I.loteVacas);
    clicar('Salvar · 40 cab');
    await screen.findByText('Salvo no aparelho');
    const fila = await filaDoAparelho(cofre);
    expect(fila[0]?.lancamento.tipo).toBe('desmama');
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteGarrotes,
      loteDestinoId: I.loteVacas,
      linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 40, categoriaParaId: I.garrote }],
    });
  });
});
