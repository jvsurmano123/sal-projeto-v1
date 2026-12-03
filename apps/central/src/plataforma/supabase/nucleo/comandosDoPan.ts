import type { CelulaInformada } from '@central/aplicacao';
import type { CategoriaAnimal, Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao, type FalhaDoComando } from './chamarFuncao.ts';

type PanDoAno = { readonly fazendaId: string; readonly ano: number };

type CelulaDoPan = PanDoAno & {
  readonly revisao: number;
  readonly categoria: CategoriaAnimal;
  readonly mes: number;
};

type Resposta = Promise<Resultado<unknown, FalhaDoComando>>;

export function criarComandosDoPan(cliente: ClienteSupabase) {
  const alterar = ({ fazendaId, ano }: PanDoAno, alteracao: Readonly<Record<string, unknown>>): Resposta =>
    chamarFuncao(cliente, 'salvar-rascunho', { tipo: 'pan', fazendaId, ano, alteracao });
  return {
    criarRascunhoDoPan: (pedido: PanDoAno) => alterar(pedido, { acao: 'criar' }),
    preencherComUsoAtual: (pedido: PanDoAno) => alterar(pedido, { acao: 'preencher_com_uso_atual' }),
    editarCelulaDoPan: ({ revisao, categoria, mes, celula, ...pan }: CelulaDoPan & { celula: CelulaInformada }) =>
      alterar(pan, { acao: 'editar_celula', revisao, categoria, mes, celula }),
    editarCabecasPlanejadas: ({ revisao, categoria, mes, cabecas, ...pan }: CelulaDoPan & { cabecas: number }) =>
      alterar(pan, { acao: 'editar_cabecas', revisao, categoria, mes, cabecas }),
    publicarPan: ({ fazendaId, ano, versaoEsperada }: PanDoAno & { versaoEsperada: number | null }): Resposta =>
      chamarFuncao(cliente, 'publicar-documento', { tipo: 'pan', fazendaId, ano, versaoEsperada }),
  };
}
