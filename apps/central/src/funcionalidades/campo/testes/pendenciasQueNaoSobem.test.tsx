import { act, createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirPendencias, novaFoto, novoItem } from './aparelhoComPendencias.tsx';
import { IDS_DO_CAMPO as I } from './renderizarNoCampo.tsx';

const focoNoTitulo = () =>
  waitFor(() => {
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Pendências de envio' }));
  });

describe('SAA-263 · a tela só promete o que vai acontecer', () => {
  it.each(['recusado', 'rejeitado', 'em_revisao'] as const)('só com %s não diz que envia sozinho', async (situacao) => {
    await abrirPendencias({ itens: [novoItem({ situacao })] });
    expect(await screen.findByText('Tudo guardado neste aparelho.')).toBeTruthy();
    expect(screen.queryByText(/Enviamos sozinhos/)).toBeNull();
  });

  it('com um recusado e um na fila continua prometendo o envio', async () => {
    await abrirPendencias({ itens: [novoItem({ situacao: 'recusado' }), novoItem()] });
    expect(await screen.findByText('Tudo guardado. Enviamos sozinhos quando o sinal voltar.')).toBeTruthy();
  });

  it('recusa por lançamento incompleto manda corrigir só onde dá para corrigir', async () => {
    const recusado = { situacao: 'recusado', erro: { codigo: 'lancamento_invalido', campo: null } } as const;
    await abrirPendencias({
      itens: [
        novoItem(recusado),
        novoItem(recusado, { tipo: 'acao_feita', payload: { acaoId: I.acao, observacao: null } }),
      ],
    });
    const [corrigivel, semCorrecao] = await screen.findAllByRole('listitem');
    expect(corrigivel?.textContent).toContain('O lançamento veio incompleto. Corrija ou descarte.');
    expect(semCorrecao?.textContent).toContain('O lançamento veio incompleto. Descarte e lance de novo.');
  });
});

describe('SAA-263 · R5 · o foco vai para o título quando o item focado some', () => {
  it('ao tocar em Tentar de novo', async () => {
    await abrirPendencias({ itens: [novoItem({ situacao: 'recusado' })] });
    const botao = await screen.findByRole('button', { name: 'Tentar de novo' });
    botao.focus();
    fireEvent.click(botao);
    await focoNoTitulo();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it('quando o item sobe com o foco no cartão', async () => {
    const item = novoItem({ situacao: 'recusado' });
    const { cofre } = await abrirPendencias({ itens: [item] });
    (await screen.findByRole('link', { name: 'Corrigir' })).focus();
    await act(async () => {
      await cofre.marcar([{ id: item.lancamento.id, situacao: 'aceito', erro: null, enviadoEm: null }]);
    });
    await focoNoTitulo();
  });
});

describe('SAA-263 · foto que espera o lançamento', () => {
  it.each([
    [1, 'Sobe depois do lançamento'],
    [2, 'Sobem depois do lançamento'],
  ])('com %i foto de item recusado não oferece Enviar agora', async (quantas, texto) => {
    const item = novoItem({ situacao: 'recusado' });
    const fotos = Array.from({ length: quantas }, () => novaFoto(item.lancamento.id, 'evento_nao_encontrado'));
    await abrirPendencias({ online: true, itens: [item], fotos });
    const secao = within(await screen.findByRole('region', { name: 'Fotos' }));
    expect(await secao.findByText(texto)).toBeTruthy();
    expect(secao.queryByRole('button', { name: 'Enviar agora' })).toBeNull();
    expect(secao.queryByText(/você pode tentar agora/)).toBeNull();
  });

  it('com ao menos uma foto que pode subir o botão aparece', async () => {
    const recusado = novoItem({ situacao: 'rejeitado' });
    const aceito = novoItem({ situacao: 'aceito' });
    const fotos = [novaFoto(recusado.lancamento.id), novaFoto(aceito.lancamento.id)];
    await abrirPendencias({ online: true, itens: [recusado, aceito], fotos });
    const secao = within(await screen.findByRole('region', { name: 'Fotos' }));
    expect(await secao.findByRole('button', { name: 'Enviar agora' })).toBeTruthy();
    expect(secao.queryByText(/depois do lançamento/)).toBeNull();
  });
});

describe('SAA-263 · placar 4 · o diálogo diz o que acontece com a foto', () => {
  it('avisa da foto guardada e cumpre o que disse', async () => {
    const item = novoItem({ situacao: 'recusado' });
    const { fotos } = await abrirPendencias({ itens: [item], fotos: [novaFoto(item.lancamento.id)] });
    await screen.findByText('1 foto aguardando');
    fireEvent.click(screen.getByRole('button', { name: 'Descartar lançamento' }));
    const dialogo = screen.getByRole('alertdialog');
    expect(dialogo.textContent).toContain(
      'O lançamento sai do aparelho e não será enviado. A foto continua guardada aqui, mas também não será enviada. Não dá para desfazer.',
    );
    const descartar = within(dialogo).getByRole('button', { name: 'Descartar' });
    fireEvent(
      descartar,
      Object.defineProperty(createEvent.click(descartar), 'timeStamp', { value: performance.now() + 500 }),
    );
    expect(await screen.findByText('Esta foto ficou sem lançamento')).toBeTruthy();
    expect(fotos.fotos()).toHaveLength(1);
  });

  it('sem foto no aparelho não fala de foto', async () => {
    await abrirPendencias({ itens: [novoItem({ situacao: 'recusado' })] });
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar lançamento' }));
    expect(screen.getByRole('alertdialog').textContent).not.toMatch(/foto/);
  });
});
