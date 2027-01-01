import type { FatoDoCampo, UsuarioParaAutorizar } from '@central/dominio';
import { HOJE_NO_CAMPO, lancamentoDeTeste } from '@central/dominio/testes';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from './renderizarNoCampo.tsx';

const VISITA = '01900000-0000-7000-9200-000000000001';
const ACAO = '01900000-0000-7000-9200-000000000002';
const EM = '2026-12-03T14:00:00.000Z';

const CONSULTOR: UsuarioParaAutorizar = {
  id: I.usuario,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: ['consultor'],
};

const COMENTARIO: FatoDoCampo = { tipo: 'acao_comentada', payload: { acaoId: I.acao, texto: 'Cerca caída' } };
const OBSERVACAO: FatoDoCampo = {
  tipo: 'observacao',
  payload: { visitaId: VISITA, texto: 'Bebedouro sujo', em: EM },
};
const ACAO_GERADA: FatoDoCampo = {
  tipo: 'acao_gerada',
  payload: {
    acaoId: ACAO,
    visitaId: VISITA,
    itemId: 'cocho',
    titulo: 'Trocar o cocho',
    detalhe: 'Cocho rachado',
    area: 'nutricao',
    prioridade: 'alta',
    prazo: '2026-12-10',
    responsavelId: I.usuario,
    em: EM,
  },
};

async function abrirCorrecao(fato: FatoDoCampo, codigo = 'texto_obrigatorio') {
  const lancamento = lancamentoDeTeste(fato);
  const tela = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, usuario: CONSULTOR });
  await tela.cofre.enfileirar({
    fazendaId: I.fazenda,
    autorId: I.usuario,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao: 'recusado',
    erro: { codigo, campo: null },
    enviadoEm: EM,
    lancamento,
  });
  return {
    ...tela,
    lancamento,
    abrir: async () => fireEvent.click(await screen.findByRole('link', { name: 'Corrigir' })),
  };
}

const CASOS = [
  [COMENTARIO, 'Comentário', 'Cerca caída', 'Escreva o comentário', 'texto'],
  [OBSERVACAO, 'Observação', 'Bebedouro sujo', 'Escreva a observação', 'texto'],
  [ACAO_GERADA, 'O que fazer', 'Trocar o cocho', 'Escreva o que precisa ser feito', 'titulo'],
] as const;

describe('SAA-263 · placar 10 · corrigir texto recusado sem digitar de novo', () => {
  it.each(CASOS)('N7 · $tipo abre com o texto digitado e volta corrigido para a fila', async (...caso) => {
    const [fato, rotulo, digitado, vazio, chave] = caso;
    const { cofre, abrir } = await abrirCorrecao(fato);
    await abrir();
    const campo = await screen.findByLabelText<HTMLTextAreaElement>(rotulo);
    expect(campo.value).toBe(digitado);
    fireEvent.change(campo, { target: { value: '   ' } });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: vazio }).disabled).toBe(true);
    fireEvent.change(campo, { target: { value: `${digitado} hoje` } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    await waitFor(async () => {
      const fila = await cofre.lerFila(I.fazenda);
      expect(fila.map(({ situacao }) => situacao)).toEqual(['aguardando_envio']);
      expect(fila[0]?.lancamento.payload).toEqual({ ...fato.payload, [chave]: `${digitado} hoje` });
    });
  });

  it('N7 · sair sem salvar mantém o texto original na fila', async () => {
    const { cofre, abrir, lancamento } = await abrirCorrecao(OBSERVACAO);
    await abrir();
    fireEvent.change(await screen.findByLabelText('Observação'), { target: { value: 'outro texto' } });
    fireEvent.click(screen.getByRole('link', { name: 'Fechar' }));
    await screen.findByRole('heading', { level: 1, name: 'Pendências de envio' });
    expect((await cofre.lerFila(I.fazenda))[0]?.lancamento).toEqual(lancamento);
  });

  it('N7 · o detalhe da ação pode ficar vazio', async () => {
    const { cofre, abrir } = await abrirCorrecao(ACAO_GERADA);
    await abrir();
    const detalhe = await screen.findByLabelText<HTMLTextAreaElement>('Detalhe');
    expect(detalhe.value).toBe('Cocho rachado');
    fireEvent.change(detalhe, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    await waitFor(async () => {
      expect((await cofre.lerFila(I.fazenda))[0]?.lancamento.payload).toMatchObject({ detalhe: null });
    });
  });

  it.each([
    ['texto_obrigatorio', 'O texto ficou vazio. Toque em Corrigir e escreva.'],
    ['acao_nao_encontrada', 'Esta ação não está mais na lista. Avise o gerente ou descarte este item.'],
    ['acao_ja_feita', 'Esta ação já foi marcada como feita. Você pode descartar este item.'],
  ])('%s explica o motivo em palavras', async (codigo, texto) => {
    await abrirCorrecao(COMENTARIO, codigo);
    expect(await screen.findByText(texto)).toBeTruthy();
  });
});
