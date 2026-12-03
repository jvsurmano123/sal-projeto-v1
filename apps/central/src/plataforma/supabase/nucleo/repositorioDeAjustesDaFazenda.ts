import type { AjusteDaFazendaRegistrado, RepositorioDeAjustesDaFazenda } from '@central/aplicacao';
import { ErroInterno, falha, paraInstante, sucesso, type AjusteLocalDaFazenda } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { recusarEscrita } from './recusarEscrita.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';

type ValoresDoAjuste = AjusteLocalDaFazenda['valores'];

type CampoAjustavel = keyof ValoresDoAjuste;

type LinhaDoAjuste = {
  readonly chave: string;
  readonly valor: number;
  readonly justificativa: string;
  readonly autor_id: string;
  readonly criado_em: string;
};

const CHAVE_DO_CAMPO = {
  ofertaDeForragemNasAguas: 'oferta_forragem_aguas',
  ofertaDeForragemNaSeca: 'oferta_forragem_seca',
  consumoDoPesoVivo: 'consumo_pv',
  mesDeInicioDasAguas: 'mes_inicio_aguas',
} as const satisfies Readonly<Record<CampoAjustavel, string>>;

const CAMPOS_AJUSTAVEIS = Object.keys(CHAVE_DO_CAMPO).filter(
  (campo): campo is CampoAjustavel => campo in CHAVE_DO_CAMPO,
);

function campoDaChave(chave: string): CampoAjustavel {
  const campo = CAMPOS_AJUSTAVEIS.find((ajustavel) => CHAVE_DO_CAMPO[ajustavel] === chave);
  if (campo === undefined) throw new ErroInterno(`ajuste da fazenda com chave desconhecida: ${chave}`);
  return campo;
}

function instanteDoBanco(registradoEm: string) {
  return paraInstante(Date.parse(registradoEm));
}

function ajusteDasLinhas(linhas: ReadonlyArray<LinhaDoAjuste>): AjusteDaFazendaRegistrado | null {
  const [primeira] = linhas;
  if (primeira === undefined) return null;
  const valores: { -readonly [C in CampoAjustavel]?: number } = {};
  for (const linha of linhas) valores[campoDaChave(linha.chave)] = linha.valor;
  return {
    ajuste: { justificativa: primeira.justificativa, valores },
    autorId: primeira.autor_id,
    registradoEm: instanteDoBanco(primeira.criado_em),
  };
}

export function criarRepositorioDeAjustesDaFazendaSupabase(cliente: ClienteSupabase): RepositorioDeAjustesDaFazenda {
  return {
    ler: async (fazendaId) => {
      const { data, error, status } = await cliente
        .from('padrao_ajuste_fazenda')
        .select('chave, valor, justificativa, autor_id, criado_em')
        .eq('fazenda_id', fazendaId)
        .eq('padrao_tipo', 'parametros_manejo')
        .is('pasto_id', null)
        .eq('ativo', true)
        .order('chave');
      return error === null ? sucesso(ajusteDasLinhas(data)) : falha(falhaDaConsulta(status));
    },
    salvar: recusarEscrita,
  };
}
