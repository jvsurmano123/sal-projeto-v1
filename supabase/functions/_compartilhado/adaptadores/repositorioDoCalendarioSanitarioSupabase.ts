import type { RepositorioDoCalendarioSanitario } from '@central/aplicacao';
import { esquemaDaEntradaDoCalendarioSanitario, type Json } from '@central/contratos';
import { ErroInterno, type CalendarioSanitarioInformado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import {
  lerDocumentoDoNucleo,
  montarDocumento,
  temVersao,
  type ChaveDoDocumento,
  type VersaoLida,
} from './documentoDoNucleoSupabase.ts';
import { criarGravacaoDoDocumento } from './gravacaoDoDocumentoSupabase.ts';
import { juntarTodasAsPaginas } from './todasAsPaginas.ts';

const COLUNAS_DO_ITEM = 'categoria_id, mes, produto_id, dose, unidade_dose, obrigatorio';

export type LinhaDoItemDoCalendario = {
  readonly categoria_id: string;
  readonly mes: number;
  readonly produto_id: string;
  readonly dose: number;
  readonly unidade_dose: string;
  readonly obrigatorio: boolean;
};

export function calendarioDaEntrada(entrada: unknown): CalendarioSanitarioInformado {
  const lida = esquemaDaEntradaDoCalendarioSanitario.safeParse(entrada);
  if (!lida.success) throw new ErroInterno('calendário sanitário gravado fora do formato');
  return lida.data;
}

export function calendarioDasLinhas(linhas: ReadonlyArray<LinhaDoItemDoCalendario>): CalendarioSanitarioInformado {
  return calendarioDaEntrada({
    itens: linhas.map((linha) => ({
      categoriaId: linha.categoria_id,
      mes: linha.mes,
      produtoId: linha.produto_id,
      dose: linha.dose,
      unidadeDose: linha.unidade_dose,
      obrigatorio: linha.obrigatorio,
    })),
  });
}

export function calendarioParaOBanco({ itens }: CalendarioSanitarioInformado): Json {
  return { itens: itens.map((item) => ({ ...item })) };
}

async function lerCalendarioDaVersao(cliente: ClienteDoServidor, { cabecalho, entrada }: VersaoLida) {
  if (entrada !== null) return calendarioDaEntrada(entrada);
  const lido = await juntarTodasAsPaginas((de, ate) =>
    cliente
      .from('calendario_sanitario_item')
      .select(COLUNAS_DO_ITEM)
      .eq('documento_versao_id', cabecalho.id)
      .order('mes')
      .order('categoria_id')
      .order('produto_id')
      .order('id')
      .range(de, ate),
  );
  if (lido.error !== null) throw new ErroInterno(`falha ao ler o calendário sanitário: ${String(lido.status)}`);
  return calendarioDasLinhas(lido.data ?? []);
}

const PARA_O_BANCO = { entrada: calendarioParaOBanco, conteudo: calendarioParaOBanco };

export function criarRepositorioDoCalendarioSanitarioSupabase(
  cliente: ClienteDoServidor,
  autorId: string,
): RepositorioDoCalendarioSanitario {
  const chaveDo = (fazendaId: string, ano: number): ChaveDoDocumento => ({
    fazendaId,
    tipo: 'calendario_sanitario',
    ano,
  });
  const gravar = criarGravacaoDoDocumento(cliente, autorId, PARA_O_BANCO);
  return {
    buscar: async (fazendaId, ano) => {
      const lido = await lerDocumentoDoNucleo(cliente, chaveDo(fazendaId, ano));
      if (!temVersao(lido)) return undefined;
      const documento = await montarDocumento(lido, {
        daVigente: (versao) => lerCalendarioDaVersao(cliente, versao),
        doRascunho: (entrada) => Promise.resolve(calendarioDaEntrada(entrada)),
      });
      return { ...documento, revisao: lido.revisao };
    },
    guardar: (fazendaId, ano, gravacao) => gravar(chaveDo(fazendaId, ano), gravacao),
  };
}
