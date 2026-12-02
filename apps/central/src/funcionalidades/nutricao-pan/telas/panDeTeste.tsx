import {
  REVISAO_DE_DOCUMENTO_NOVO,
  criarCriarRascunhoDoPan,
  criarEditarCelulaDoPan,
  type CelulaInformada,
} from '@central/aplicacao';
import { criarPanDaFazendaExemploEmMemoria, type PanDaFazendaExemploEmMemoria } from '@central/aplicacao/testes';
import type { CategoriaAnimal } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';

export const PEDIDO_DO_PAN = {
  usuario: CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
  fazendaId: 'fazenda-exemplo',
  ano: 2027,
};
const MESES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const CATEGORIAS: ReadonlyArray<CategoriaAnimal> = ['garrote', 'vaca_com_cria', 'bezerro_mamando'];
const CONSUMO_NO_MINERAL: Partial<Record<CategoriaAnimal, number>> = { garrote: 100, vaca_com_cria: 80 };

export type CelulaDoExemplo = (categoria: CategoriaAnimal, mes: number) => CelulaInformada;

export const PLANO_DO_EXEMPLO: CelulaDoExemplo = (categoria, mes) => {
  const consumo = CONSUMO_NO_MINERAL[categoria];
  if (consumo === undefined || mes > 2) return { tipo: 'sem_suplementacao' };
  return { tipo: 'suplemento', suplementoId: 'mineral-m', consumo };
};

export async function semearPan(pan: PanDaFazendaExemploEmMemoria, celula: CelulaDoExemplo = PLANO_DO_EXEMPLO) {
  await criarCriarRascunhoDoPan(pan)(PEDIDO_DO_PAN);
  const editarCelulaDoPan = criarEditarCelulaDoPan(pan);
  for (const categoria of CATEGORIAS) {
    for (const mes of MESES) {
      const lido = await pan.pans.ler(PEDIDO_DO_PAN.fazendaId, PEDIDO_DO_PAN.ano);
      const revisao = lido.ok && lido.valor !== null ? lido.valor.revisao : REVISAO_DE_DOCUMENTO_NOVO;
      await editarCelulaDoPan({ ...PEDIDO_DO_PAN, categoria, mes, celula: celula(categoria, mes), revisao });
    }
  }
  return pan;
}

export function abrirPan(cenario: CenarioDaCentral = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho: '/fazendas/fazenda-exemplo/pan',
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    ...cenario,
  });
}

export async function abrirPanSemeado(celula?: CelulaDoExemplo) {
  const pan = await semearPan(criarPanDaFazendaExemploEmMemoria(), celula);
  const aberta = abrirPan({ pan });
  await screen.findByRole('table', { name: /Grade do PAN 2027/ });
  return aberta;
}

export function celula(rotulo: string): HTMLInputElement {
  const campo = screen.getByRole('textbox', { name: rotulo });
  if (!(campo instanceof HTMLInputElement)) throw new Error(`${rotulo} não é um campo`);
  return campo;
}

export function digitar(rotulo: string, texto: string) {
  const campo = celula(rotulo);
  fireEvent.focus(campo);
  fireEvent.change(campo, { target: { value: texto } });
  fireEvent.blur(campo);
}
