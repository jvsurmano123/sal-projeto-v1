import type { FatoDoCampo } from '@central/dominio';
import { esquemaDoLancamentoDoCampo } from '@central/contratos';
import { lancamentoDeTeste } from '@central/dominio/testes';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LIMITE_DO_TEXTO } from '../componentes/limiteDoTexto.ts';
import { abrirPendencias, novoItem } from './aparelhoComPendencias.tsx';
import { IDS_DO_CAMPO as I } from './renderizarNoCampo.tsx';

const comentario = (texto: string): FatoDoCampo => ({ tipo: 'acao_comentada', payload: { acaoId: I.acao, texto } });
const vedacao = (motivoOutro: string): FatoDoCampo => ({
  tipo: 'vedacao',
  payload: { pastoId: I.acao, inicio: '2026-12-03', fim: '2026-12-20', motivo: 'outro', motivoOutro },
});
const entrada = (observacao: string): FatoDoCampo => ({
  tipo: 'estoque_entrada',
  payload: { insumoId: I.acao, embalagemId: null, embalagens: 1, observacao },
});
const baixa = (motivo: string): FatoDoCampo => ({
  tipo: 'estoque_baixa',
  payload: { itens: [{ insumoId: I.acao, quilos: 1 }], motivo },
});
const ajuste = (motivo: string): FatoDoCampo => ({
  tipo: 'estoque_ajuste',
  payload: { insumoId: I.acao, quilosContados: 1, saldoNaContagem: 2, motivo },
});
const batida = (observacao: string): FatoDoCampo => ({
  tipo: 'batida',
  payload: { suplementoId: I.mineral, formulaVersaoId: I.acao, sacos: 1, extras: [], observacao },
});
const compra = (gta: string): FatoDoCampo => ({
  tipo: 'compra',
  payload: { loteId: I.loteGarrotes, novoNome: null, pastoId: I.acao, linhas: [], gta },
});
const observacaoDaVisita = (texto: string): FatoDoCampo => ({
  tipo: 'observacao',
  payload: { visitaId: I.acao, texto, em: '2026-12-03T14:00:00.000Z' },
});

const COM_LIMITE = [
  ['acao_comentada', 'Comentário', comentario],
  ['vedacao', 'Qual motivo?', vedacao],
  ['estoque_entrada', 'Observação (NF)', entrada],
  ['estoque_baixa', 'Motivo (obrigatório)', baixa],
  ['estoque_ajuste', 'Motivo (obrigatório)', ajuste],
  ['batida', 'Observação', batida],
  ['compra', 'GTA', compra],
] as const;

const aceita = (fato: FatoDoCampo) => esquemaDoLancamentoDoCampo.safeParse(lancamentoDeTeste(fato)).success;

async function abrirCorrecao(fato: FatoDoCampo, campo: string) {
  const erro = { codigo: 'lancamento_invalido', campo };
  const tela = await abrirPendencias({ itens: [novoItem({ situacao: 'recusado', erro }, fato)] });
  fireEvent.click(await screen.findByRole('link', { name: 'Corrigir' }));
  return tela;
}

describe('SAA-263 · item em revisão', () => {
  it('não culpa outro celular quando a causa não é conhecida', async () => {
    await abrirPendencias({ itens: [novoItem({ situacao: 'em_revisao' })] });
    expect(
      await screen.findByText('Foi para a revisão. O gerente vai decidir. Não precisa lançar de novo.'),
    ).toBeTruthy();
    expect(screen.queryByText(/Outro celular/)).toBeNull();
  });

  it('o vínculo desativado continua explicado', async () => {
    const erro = { codigo: 'vinculo_desativado', campo: null };
    await abrirPendencias({ itens: [novoItem({ situacao: 'em_revisao', erro })] });
    expect(await screen.findByText(/O vínculo com esta fazenda foi desativado/)).toBeTruthy();
  });
});

describe('SAA-263 · texto acima do limite', () => {
  it.each(COM_LIMITE)('%s: o limite da tela é o do contrato', (_, _rotulo, fato) => {
    expect(aceita(fato('a'.repeat(LIMITE_DO_TEXTO)))).toBe(true);
    expect(aceita(fato('a'.repeat(LIMITE_DO_TEXTO + 1)))).toBe(false);
  });

  it.each(COM_LIMITE)('%s: avisa, bloqueia e não corta o texto', async (_, rotulo, fato) => {
    const longo = 'a'.repeat(LIMITE_DO_TEXTO + 12);
    await abrirCorrecao(fato(longo), 'payload.observacao');
    const campo = await screen.findByLabelText<HTMLTextAreaElement>(rotulo);
    expect(campo.value).toBe(longo);
    expect(screen.getByText('Passou 12 letras do limite de 2.000. Encurte para salvar.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Encurte o texto' }).disabled).toBe(true);
    fireEvent.change(campo, { target: { value: 'a'.repeat(LIMITE_DO_TEXTO - 1) } });
    expect(screen.getByText('Espaço para mais 1 letra.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Salvar correção' }).disabled).toBe(false);
  });

  it('encurtado, volta para a fila com o texto novo', async () => {
    const { cofre } = await abrirCorrecao(comentario('a'.repeat(LIMITE_DO_TEXTO + 1)), 'payload.texto');
    const campo = await screen.findByLabelText('Comentário');
    expect(screen.getByText(/não aceitou o campo “Texto”/)).toBeTruthy();
    fireEvent.change(campo, { target: { value: 'Cerca caída' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    await waitFor(async () => {
      const [item] = await cofre.lerFila(I.fazenda);
      expect(item?.situacao).toBe('aguardando_envio');
      expect(item?.lancamento.payload).toMatchObject({ texto: 'Cerca caída' });
    });
  });

  it('a observação da visita não tem limite no contrato e não é bloqueada', async () => {
    const longo = 'a'.repeat(LIMITE_DO_TEXTO + 1);
    expect(aceita(observacaoDaVisita(longo))).toBe(true);
    await abrirCorrecao(observacaoDaVisita(longo), 'payload.texto');
    expect(await screen.findByLabelText('Observação')).toBeTruthy();
    expect(screen.queryByText(/do limite de/)).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Salvar correção' }).disabled).toBe(false);
  });
});
