import { esquemaDoLancamentoDoCampo } from '@central/contratos';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { abrir, esperarNaFila } from '../../rotina/testes/apoio.ts';
import { ACAO_FEITA, consultor, desligarGps, ligarGps, pacoteDaVisita, preparoCru } from './preparoDeTeste.ts';

const SEM_HISTORICO =
  'Sem o histórico neste celular. Ele aparece quando sincronizar. A visita pode ser feita assim mesmo.';

type Papel = Parameters<typeof consultor>[0];

async function chegar(preparo?: unknown, papel: Papel = 'consultor_responsavel') {
  const pacote = pacoteDaVisita(preparo === undefined ? {} : { preparo });
  const aberta = await abrir('visita/nova', { usuario: consultor(papel), pacote });
  fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
  await screen.findByRole('button', { name: 'Ir para a saída' });
  return aberta;
}

const preparoNaTela = () => within(screen.getByRole('region', { name: 'Antes de entrar' }));
const combinado = () => within(screen.getByRole('region', { name: 'O que ficou combinado' }));

beforeEach(ligarGps);
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  desligarGps();
});

describe('SAA-267 · placar 9 · o preparo no celular, sem sinal', () => {
  it('mostra última visita, itens pendentes, ações, alertas e a data em que foi baixado', async () => {
    await chegar(preparoCru());
    const texto = screen.getByRole('region', { name: 'Antes de entrar' }).textContent;
    for (const parte of [
      'Baixado em 02/12 às 17:40',
      'Última visita · 23/11',
      'Pasto curto no Retiro Sede.',
      'Cocho limpoProblemaSobra velha',
      'Vedar o pastoMarta de Teste · prazo 30/11Vencida',
      'Limpar os cochosJoão de Teste · prazo 10/12Feita, a conferir',
      'Consumo abaixo do previstoCríticoLote 3 · desde 01/12',
    ])
      expect(texto).toContain(parte);
    expect(texto).not.toContain('Invasoras');
  });

  it('já aparece na chegada, antes do check-in', async () => {
    await abrir('visita/nova', {
      usuario: consultor('consultor_responsavel'),
      pacote: pacoteDaVisita({ preparo: preparoCru() }),
    });
    expect(await screen.findByText('Última visita · 23/11')).toBeDefined();
  });

  it('vem antes do roteiro e recolhe depois da primeira resposta, sem sumir', async () => {
    const { cofre } = await chegar(preparoCru());
    const preparo = screen.getByRole('region', { name: 'Antes de entrar' });
    const roteiro = screen.getByRole('list', { name: 'Itens do roteiro' });
    expect(preparo.compareDocumentPosition(roteiro)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(within(roteiro).getByRole('button', { name: /Cocho limpo/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Ok' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar item' }));
    await esperarNaFila(cofre, 2);
    await waitFor(() => {
      expect(screen.queryByText('Última visita · 23/11')).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Antes de entrar' }));
    expect(screen.getByText('Última visita · 23/11')).toBeDefined();
  });

  it.each([
    ['pacote antigo, sem o preparo', undefined],
    ['preparo que esta versão não entende', { fazendaId: 1 }],
  ])('%s: avisa e o roteiro segue aberto', async (_, preparo) => {
    await chegar(preparo);
    expect(preparoNaTela().getByText(SEM_HISTORICO)).toBeDefined();
    expect(screen.getByRole('list', { name: 'Itens do roteiro' })).toBeDefined();
  });

  it.each([
    ['sem ação combinada', { acoes: [] }],
    ['com ação combinada', {}],
  ])('sem visita entregue diz só o que sabe: %s', async (_, preparo) => {
    await chegar(preparoCru({ ...preparo, ultima: null, alertas: [] }));
    expect(screen.getByText('Nenhuma visita entregue antes desta.')).toBeDefined();
    expect(preparoNaTela().queryByText(/primeira visita|nada combinado/i)).toBeNull();
  });

  it('com a visita anterior não entregue, diz que o combinado está cumprido', async () => {
    const anterior = { visitaId: 'visita-anterior', encerradaEm: '2026-11-23T15:00:00Z' };
    await chegar(preparoCru({ acoes: [], ultima: null, alertas: [], anterior }));
    expect(combinado().getByText('Tudo o que foi combinado está cumprido.')).toBeDefined();
    expect(screen.getByText('Nenhuma visita entregue antes desta.')).toBeDefined();
  });

  it('nada pendente tem texto próprio', async () => {
    await chegar(preparoCru({ acoes: [] }));
    expect(screen.getByText('Tudo o que foi combinado está cumprido.')).toBeDefined();
  });
});

describe('SAA-267 · placar 10 · validar ou reabrir sem sinal', () => {
  it('valida a ação feita e mostra que a decisão está guardada', async () => {
    const { cofre } = await chegar(preparoCru());
    fireEvent.click(combinado().getByRole('button', { name: 'Está feito: validar Limpar os cochos' }));
    const validada = (await esperarNaFila(cofre, 2)).at(-1);
    expect(esquemaDoLancamentoDoCampo.safeParse(validada).success).toBe(true);
    expect(validada).toMatchObject({ tipo: 'acao_validada', payload: { acaoId: ACAO_FEITA } });
    expect(await screen.findByText('Decisão guardada neste celular. Sobe quando tiver sinal.')).toBeDefined();
    expect(combinado().getByText('Cumprida')).toBeDefined();
    expect(screen.queryByRole('button', { name: /Está feito: validar/ })).toBeNull();
  });

  it('reabrir só salva com motivo', async () => {
    const { cofre } = await chegar(preparoCru());
    fireEvent.click(combinado().getByRole('button', { name: 'Não está: reabrir Limpar os cochos' }));
    const semMotivo = screen.getByRole('button', { name: /Escreva o motivo/ });
    fireEvent.click(semMotivo);
    expect(await esperarNaFila(cofre, 1)).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Por que reabrir?'), { target: { value: ' Faltou um lado ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir ação: Limpar os cochos' }));
    expect((await esperarNaFila(cofre, 2)).at(-1)).toMatchObject({
      tipo: 'acao_reaberta',
      payload: { acaoId: ACAO_FEITA, motivo: 'Faltou um lado' },
    });
    expect(await screen.findByText('Reaberta: Faltou um lado')).toBeDefined();
  });

  it('quem não valida ação vê o preparo sem os botões', async () => {
    await chegar(preparoCru(), 'gestor_regiao');
    expect(combinado().getByText('Feita, a conferir')).toBeDefined();
    expect(screen.queryByRole('button', { name: /validar|reabrir/ })).toBeNull();
  });
});
