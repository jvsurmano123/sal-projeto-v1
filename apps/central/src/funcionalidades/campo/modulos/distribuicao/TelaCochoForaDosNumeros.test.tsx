import type { CofreDoCampo, NovoItemDaFila } from '@central/aplicacao';
import type { EventoDoPacote, PayloadsDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';
import { mensagemDoErro } from './apoio/mensagensDeErro.ts';

const LISTA = `/campo/${I.fazenda}/distribuicao`;
const COCHO = `${LISTA}/${I.cochoBuriti}`;
const COCHO_DO_IPE = '00000000-0000-4000-8952-000000000051';
const JOAO = '00000000-0000-4000-8952-000000000041';
const ONTEM = '2026-12-02';
const HA_70_DIAS = '2026-09-24';
const SACOS_SEM_SALDO = 500;
const MARCA = 'Ainda não entrou nos números';
const RODAPE = 'Já lançado. Veja em Pendências';
const CAPATAZ = { perfil: 'capataz', retiros: [I.retiroNorte] } as const;

const PAYLOAD: PayloadsDoCampo['distribuicao'] = {
  cochoId: I.cochoBuriti,
  loteId: I.loteGarrotes,
  suplementoId: I.mineral,
  sacos: SACOS_SEM_SALDO,
  instrucaoSacos: 1,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

type Mudancas = Partial<Omit<NovoItemDaFila, 'lancamento'>> & { readonly diaFato?: string; readonly sacos?: number };

function guardado({ diaFato = HOJE_NO_CAMPO, sacos = SACOS_SEM_SALDO, ...resto }: Mudancas = {}): NovoItemDaFila {
  const fato = { tipo: 'distribuicao', payload: { ...PAYLOAD, sacos } } as const;
  return {
    fazendaId: I.fazenda,
    lancamento: lancamentoDeTeste(fato, { diaFato, registradoEm: '2026-12-03T11:12:00.000Z' }),
    autorId: I.usuario,
    autorNome: null,
    hoje: diaFato,
    decisao: 'pode',
    situacao: 'aguardando_envio',
    erro: null,
    enviadoEm: null,
    ...resto,
  };
}

function pacoteComTresParadas() {
  const base = pacoteDoCampoDeTeste({ versoes: {} });
  const ligacao = { cochoId: I.cochoBuriti, suplementoId: I.mineral, categorias: [] };
  return {
    ...base,
    cochos: [...base.cochos, { id: COCHO_DO_IPE, nome: 'Cocho do Ipê', pastoId: I.pastoIpe, principal: true }],
    cochosDosLotes: [
      { ...ligacao, loteId: I.loteGarrotes },
      { ...ligacao, loteId: I.loteVacas },
      { ...ligacao, loteId: I.loteGarrotes, cochoId: COCHO_DO_IPE },
    ],
  };
}

async function guardar(cofre: CofreDoCampo, item: NovoItemDaFila) {
  await act(async () => {
    await cofre.enfileirar(item);
  });
}

async function abrirBloqueado(item = guardado()) {
  const tela = await renderizarNoCampo({ caminho: COCHO, ...CAPATAZ, pacote: pacoteComTresParadas() });
  fireEvent.change(await screen.findByLabelText('Quantos sacos colocou no cocho?'), { target: { value: '5' } });
  await guardar(tela.cofre, item);
  await screen.findByRole('button', { name: RODAPE });
  return tela;
}

function avisoDoFormulario(): string {
  const avisos = screen.getAllByRole('status').map(({ textContent }) => textContent);
  return avisos.find((texto) => texto.startsWith('Atenção:')) ?? '';
}

describe('SAA-263 · placar 9 · cocho com lançamento fora dos números', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('N2 · toda parada do cocho sai de A fazer e de Próximo, e o resumo soma o total', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: LISTA, ...CAPATAZ, pacote: pacoteComTresParadas() });
    await screen.findByRole('region', { name: 'Cocho do Buriti' });
    await guardar(cofre, guardado());
    expect(await screen.findByRole('group', { name: /0 enviados, 2 no aparelho, 0 falharam, 1 falta$/ })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Cocho do Ipê' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Cocho do Buriti' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'A fazer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Feitos hoje · 2/ }));
    const feitos = within(screen.getByRole('region', { name: 'Feitos hoje' }));
    expect(feitos.getAllByText(MARCA)).toHaveLength(2);
    expect(feitos.getAllByText('Na fila')).toHaveLength(2);
    expect(feitos.getAllByText('500 sacos · Sal mineral 80')).toHaveLength(2);
  });

  it('N2 · a rota do dia marca as paradas do cocho e aponta a próxima para outro cocho', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `${LISTA}/rota`,
      ...CAPATAZ,
      pacote: pacoteComTresParadas(),
    });
    await screen.findByText('Próxima');
    await guardar(cofre, guardado());
    expect(await screen.findAllByText(MARCA)).toHaveLength(2);
    expect(screen.getByText('Próxima').closest('a')?.textContent).toContain('Cocho do Ipê');
  });

  it('N3 · com o cocho bloqueado, o botão não grava, a voz só abre a tela dela e o aviso leva a Pendências', async () => {
    const { cofre, roteador } = await abrirBloqueado();
    expect(avisoDoFormulario()).toBe(
      'Atenção: Este cocho já tem 500 sacos lançados às 07:12, por você. O lançamento está guardado neste aparelho e ainda não entrou nos números.',
    );
    expect(screen.queryByRole('radiogroup', { name: 'O que é este lançamento?' })).toBeNull();
    expect(screen.queryByText(/vira outro lançamento/)).toBeNull();
    const pendencias = screen.getByRole('link', { name: 'Ver em Pendências' });
    expect(pendencias.getAttribute('href')).toBe(`/campo/${I.fazenda}/pendencias`);
    expect(pendencias.className).toContain('min-h-14');
    fireEvent.click(screen.getByRole('button', { name: RODAPE }));
    fireEvent.click(screen.getByRole('button', { name: 'Lançar falando' }));
    await waitFor(() => {
      expect(roteador.state.location.pathname).toBe(`/campo/${I.fazenda}/voz`);
    });
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it.each([
    ['outro cocho', `${LISTA}/${COCHO_DO_IPE}`, guardado()],
    ['outro dia', COCHO, guardado({ diaFato: ONTEM })],
  ])('N3 · %s grava normalmente', async (_, caminho, item) => {
    const { cofre } = await renderizarNoCampo({ caminho, ...CAPATAZ, pacote: pacoteComTresParadas() });
    await screen.findByRole('button', { name: 'Mais um saco' });
    await guardar(cofre, item);
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 1 saco' }));
    expect(await screen.findByText('Salvo · 1 saco')).toBeTruthy();
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(2);
  });

  it('N3 · dois toques seguidos em Salvar gravam um lançamento só', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, ...CAPATAZ });
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um saco' }));
    const salvar = screen.getByRole('button', { name: 'Salvar · 1 saco' });
    fireEvent.click(salvar);
    fireEvent.click(salvar);
    expect(await screen.findByText('Salvo · 1 saco')).toBeTruthy();
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it('N4 · recusado com o formulário aberto: o bloqueio some e a quantidade continua', async () => {
    const item = guardado();
    const { cofre } = await abrirBloqueado(item);
    const erro = { codigo: 'produto_pronto_insuficiente', campo: null };
    await act(async () => {
      await cofre.marcar([{ id: item.lancamento.id, situacao: 'recusado', erro, enviadoEm: null }]);
    });
    expect(await screen.findByRole('button', { name: 'Salvar · 5 sacos' })).toBeTruthy();
    expect(screen.getByLabelText('Quantos sacos colocou no cocho?')).toHaveProperty('value', '5');
    expect(avisoDoFormulario()).toBe('');
  });

  it('N4 · o erro antigo não volta quando o bloqueio termina', async () => {
    const item = guardado();
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, ...CAPATAZ });
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um saco' }));
    vi.spyOn(cofre, 'enfileirar').mockRejectedValueOnce(new Error('sem espaço'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 1 saco' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    await guardar(cofre, item);
    await screen.findByRole('button', { name: RODAPE });
    await act(async () => {
      await cofre.descartar(item.lancamento.id);
    });
    expect(await screen.findByRole('button', { name: 'Salvar · 1 saco' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('N4 e N5 · quando entra nos números, voltam as duas opções e a quantidade continua', async () => {
    const item = guardado();
    const { cofre } = await abrirBloqueado(item);
    const base = pacoteComTresParadas();
    const suplementos = base.suplementos.map((suplemento) => ({ ...suplemento, sacos: 600 }));
    await act(async () => {
      await cofre.guardarPacote({ ...base, suplementos, geradoEm: '2026-12-03T13:00:00.000Z' });
    });
    expect(await screen.findByRole('radio', { name: /Segunda distribuição/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Corrigir a anterior/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Ver em Pendências' })).toBeNull();
    expect(screen.getByLabelText('Quantos sacos colocou no cocho?')).toHaveProperty('value', '5');
  });

  it('N5 · a escolha de corrigir cai quando chega um lançamento mais novo', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, ...CAPATAZ });
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um saco' }));
    await guardar(cofre, guardado({ sacos: 2 }));
    fireEvent.click(await screen.findByRole('radio', { name: /Corrigir a anterior/ }));
    expect(screen.getByRole('button', { name: 'Salvar · 1 saco' })).toBeTruthy();
    await guardar(cofre, guardado({ sacos: 3 }));
    expect(await screen.findByRole('button', { name: 'Escolha: segunda distribuição ou corrigir' })).toBeTruthy();
  });

  it('N6 · aceito e antigo não gera cartão, contagem nem aviso', async () => {
    const antigo = guardado({ diaFato: HA_70_DIAS, situacao: 'aceito', enviadoEm: '2026-09-24T12:00:00.000Z' });
    const { cofre, roteador } = await renderizarNoCampo({ caminho: LISTA, ...CAPATAZ });
    await screen.findByRole('region', { name: 'Cocho do Buriti' });
    await guardar(cofre, antigo);
    expect(screen.getByRole('group', { name: /0 enviados, 0 no aparelho, 0 falharam, 1 falta$/ })).toBeTruthy();
    expect(screen.queryByText(MARCA)).toBeNull();
    expect(screen.queryByRole('button', { name: /Feitos hoje/ })).toBeNull();
    await act(async () => {
      await roteador.navigate(COCHO);
    });
    expect(await screen.findByRole('button', { name: 'Informe a quantidade' })).toBeTruthy();
    expect(avisoDoFormulario()).toBe('');
  });

  it.each([
    ['Antônio Batista', 'por Antônio Batista.'],
    [null, 'por outra pessoa.'],
  ])('N8 · guardado por outra pessoa (%s): o aviso diz quem foi', async (autorNome, esperado) => {
    await abrirBloqueado(guardado({ autorId: JOAO, autorNome }));
    expect(avisoDoFormulario()).toContain(esperado);
  });

  it('N2 · parada já enviada continua enviada quando outro lote do cocho fica fora dos números', async () => {
    const enviado: EventoDoPacote = {
      id: 'enviado-das-vacas',
      tipo: 'distribuicao',
      diaFato: HOJE_NO_CAMPO,
      registradoEm: '2026-12-03T10:30:00.000Z',
      autorId: I.usuario,
      situacao: 'aceito',
      payload: { ...PAYLOAD, loteId: I.loteVacas, sacos: 2 },
    };
    const pacote = { ...pacoteComTresParadas(), eventos: [enviado] };
    const { cofre } = await renderizarNoCampo({ caminho: LISTA, ...CAPATAZ, pacote });
    await screen.findByRole('region', { name: 'Cocho do Buriti' });
    await guardar(cofre, guardado());
    expect(await screen.findByRole('group', { name: /1 enviados, 1 no aparelho, 0 falharam, 1 falta$/ })).toBeTruthy();
  });

  it('R7 · a recusa do aparelho e o erro desconhecido não mostram código', () => {
    expect(mensagemDoErro('cocho_ja_lancado_no_aparelho')).toContain('Veja em Pendências');
    expect(mensagemDoErro('codigo_desconhecido')).not.toContain('codigo_desconhecido');
  });
});
