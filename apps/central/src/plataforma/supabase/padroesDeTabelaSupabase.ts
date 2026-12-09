import { falha, sucesso } from '@central/dominio';
import type {
  PadroesDeTabelaNaCentral,
  ResumoDosPadroesDeTabela,
  ResumoDoPadraoDeTabela,
} from '../../funcionalidades/padroes-maxima/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';

type LinhaDaVersao = { readonly tipo: string; readonly numero: number; readonly vigente_desde: string | null };

const TIPOS = ['categorias', 'racas', 'causas_morte'] as const;

function resumoPorTipo(linhas: ReadonlyArray<LinhaDaVersao>): ResumoDosPadroesDeTabela {
  const de = (tipo: (typeof TIPOS)[number]): ResumoDoPadraoDeTabela | null => {
    const linha = linhas.find((candidata) => candidata.tipo === tipo);
    return linha === undefined || linha.vigente_desde === null
      ? null
      : { versao: linha.numero, publicadaEm: linha.vigente_desde };
  };
  return { categorias: de('categorias'), racas: de('racas'), causas: de('causas_morte') };
}

export function criarPadroesDeTabelaSupabase(cliente: ClienteSupabase): PadroesDeTabelaNaCentral {
  return {
    lerResumo: async () => {
      const { data, error } = await cliente
        .from('padrao_versao')
        .select('tipo, numero, vigente_desde')
        .in('tipo', [...TIPOS])
        .eq('estado', 'publicada')
        .order('numero', { ascending: false });
      return error === null ? sucesso(resumoPorTipo(data)) : falha({ codigo: 'falha_no_servidor' });
    },
  };
}
