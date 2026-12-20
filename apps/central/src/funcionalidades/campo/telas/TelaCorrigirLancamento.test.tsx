import type { CofreDoCampo } from '@central/aplicacao';
import { VERSAO_DA_REGRA_DO_CAMPO, VERSAO_DO_PAYLOAD_DO_CAMPO } from '@central/dominio';
import { HOJE_NO_CAMPO } from '@central/dominio/testes';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../testes/renderizarNoCampo.tsx';

const ID = '01900000-0000-7000-9000-0000000000aa';

async function recusarDistribuicao(
  cofre: CofreDoCampo,
  autorId: string = I.usuario,
  situacao: 'recusado' | 'aguardando_envio' = 'recusado',
) {
  await cofre.enfileirar({
    fazendaId: I.fazenda,
    autorId,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao,
    erro: situacao === 'recusado' ? { codigo: 'produto_pronto_insuficiente', campo: null } : null,
    enviadoEm: situacao === 'recusado' ? '2026-12-03T14:05:00.000Z' : null,
    lancamento: {
      id: ID,
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      registradoEm: '2026-12-03T14:00:00.000Z',
      payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO,
      regraVersao: VERSAO_DA_REGRA_DO_CAMPO,
      versoesConhecidas: {},
      tipo: 'distribuicao',
      payload: {
        cochoId: I.cochoBuriti,
        loteId: I.loteGarrotes,
        suplementoId: I.mineral,
        sacos: 6,
        instrucaoSacos: 1,
        modo: 'hoje',
        detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      },
    },
  });
}

async function recusarBaixa(cofre: CofreDoCampo) {
  await cofre.enfileirar({
    fazendaId: I.fazenda,
    autorId: I.usuario,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao: 'recusado',
    erro: { codigo: 'saldo_insuficiente', campo: I.nucleo },
    enviadoEm: '2026-12-03T14:05:00.000Z',
    lancamento: {
      id: ID,
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      registradoEm: '2026-12-03T14:00:00.000Z',
      payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO,
      regraVersao: VERSAO_DA_REGRA_DO_CAMPO,
      versoesConhecidas: {},
      tipo: 'estoque_baixa',
      payload: { itens: [{ insumoId: I.nucleo, quilos: 500 }], motivo: 'Confinamento' },
    },
  });
}

describe('T-592 · corrigir lançamento recusado', () => {
  it('a distribuição que falhou abre a correção pelo cartão e volta para a fila com os sacos novos', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, perfil: 'capataz' });
    await recusarDistribuicao(cofre);
    fireEvent.click(await screen.findByRole('link', { name: 'Corrigir' }));
    expect(await screen.findByText('Motivo:')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Sacos no cocho'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    await waitFor(async () => {
      const [item] = await cofre.lerFila(I.fazenda);
      expect([item?.situacao, item?.lancamento.payload]).toMatchObject(['aguardando_envio', { sacos: 1 }]);
    });
    expect(await screen.findByRole('heading', { name: 'Pendências de envio' })).toBeTruthy();
  });

  it('a baixa de estoque recusada abre os quilos e volta para a fila sem duplicar', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, perfil: 'suplementador' });
    await recusarBaixa(cofre);
    fireEvent.click(await screen.findByRole('link', { name: 'Corrigir' }));
    expect(await screen.findByText('Motivo:')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Núcleo'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    await waitFor(async () => {
      const fila = await cofre.lerFila(I.fazenda);
      expect(fila).toHaveLength(1);
      expect([fila[0]?.situacao, fila[0]?.lancamento.payload]).toMatchObject([
        'aguardando_envio',
        { itens: [{ insumoId: I.nucleo, quilos: 1 }] },
      ]);
    });
  });

  it('correção inválida mostra o motivo e não sai da tela', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, perfil: 'capataz' });
    await recusarDistribuicao(cofre);
    fireEvent.click(await screen.findByRole('link', { name: 'Corrigir' }));
    fireEvent.change(await screen.findByLabelText('Sacos no cocho'), { target: { value: '-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect((await cofre.lerFila(I.fazenda))[0]?.situacao).toBe('recusado');
  });

  it('sem nada recusado com esse id, diz que não há o que corrigir', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias/${ID}/corrigir` });
    expect(await screen.findByText('Nada para corrigir')).toBeTruthy();
  });

  it('D-956 · a pessoa logada não corrige o lançamento recusado de outra pessoa', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/pendencias/${ID}/corrigir`,
      perfil: 'capataz',
    });
    await recusarDistribuicao(cofre, '01900000-0000-4000-8018-000000000099');
    expect(await screen.findByText('Nada para corrigir')).toBeTruthy();
  });

  it('SAA-26 · offline mostra aviso neutro, T-501 fixa e um único Exportar', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias` });
    await recusarDistribuicao(cofre, I.usuario, 'aguardando_envio');
    expect(await screen.findByText('Tudo guardado. Enviamos sozinhos quando o sinal voltar.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Sem sinal: envia sozinho|Enviar agora/ })).toBeNull();
    expect((await screen.findByText(/Sem sinal · 1 no aparelho/)).closest('.sticky')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Exportar pendências/ })).toHaveLength(1);
  });
  it('SAA-26 · online tem Enviar agora 64 px e diálogo de descarte acessível', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, online: true });
    await recusarDistribuicao(cofre);
    expect((await screen.findByRole('button', { name: 'Enviar agora' })).className).toContain('h-16');
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar lançamento' }));
    const dialogo = await screen.findByRole('alertdialog', { name: 'Descartar este lançamento?' });
    expect(document.activeElement?.textContent).toBe('Cancelar');
    fireEvent(dialogo, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar lançamento' }));
    fireEvent.mouseDown(await screen.findByRole('alertdialog'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar lançamento' }));
    const confirmar = await screen.findByRole('alertdialog');
    fireEvent.click(confirmar.querySelectorAll('button')[1] ?? confirmar);
    await expect.poll(async () => (await cofre.lerFila(I.fazenda)).length).toBe(0);
    expect(await screen.findByText('Lançamento descartado')).toBeTruthy();
  });
});
