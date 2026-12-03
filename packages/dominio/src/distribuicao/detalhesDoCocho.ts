import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { SemPlano } from '../nutricao/instrucaoDeCocho.ts';
import type { Sacos, SemPesoDoSaco } from '../nutricao/sacos.ts';

const MAXIMO_DA_OBSERVACAO = 500;
const LATITUDE_MAXIMA = 90;
const LONGITUDE_MAXIMA = 180;

export type ProblemaNoCocho =
  | { readonly tipo: 'cocho_ruim' }
  | { readonly tipo: 'reservatorio'; readonly sacosAntes: number; readonly sacosColocados: number };

export type PontoGps = {
  readonly latitude: number;
  readonly longitude: number;
  readonly precisaoEmMetros: number;
};

export type DetalhesDoCocho = {
  readonly problemas: ReadonlyArray<ProblemaNoCocho>;
  readonly observacao: string | null;
  readonly local: PontoGps | null;
};

export type DetalhesDoCochoInformados = {
  readonly problemas?: ReadonlyArray<ProblemaNoCocho>;
  readonly observacao?: string;
  readonly local?: PontoGps;
};

export type ErroDosDetalhesDoCocho =
  | { readonly codigo: 'sacos_do_reservatorio_invalidos'; readonly informado: number }
  | { readonly codigo: 'problema_repetido'; readonly tipo: ProblemaNoCocho['tipo'] }
  | { readonly codigo: 'observacao_longa_demais'; readonly maximo: number }
  | { readonly codigo: 'ponto_gps_invalido' };

export type DiferencaDaInstrucao =
  { readonly tipo: 'diferenca'; readonly sacos: number } | { readonly tipo: 'sem_instrucao' };

function ehSacoDoReservatorio(informado: number): boolean {
  return Number.isInteger(informado) && informado >= 0;
}

function erroDoProblema(
  problema: ProblemaNoCocho,
  anteriores: ReadonlyArray<ProblemaNoCocho>,
): ErroDosDetalhesDoCocho | undefined {
  if (anteriores.some(({ tipo }) => tipo === problema.tipo))
    return { codigo: 'problema_repetido', tipo: problema.tipo };
  if (problema.tipo === 'cocho_ruim') return undefined;
  const invalido = [problema.sacosAntes, problema.sacosColocados].find((sacos) => !ehSacoDoReservatorio(sacos));
  return invalido === undefined ? undefined : { codigo: 'sacos_do_reservatorio_invalidos', informado: invalido };
}

function erroDosProblemas(problemas: ReadonlyArray<ProblemaNoCocho>): ErroDosDetalhesDoCocho | undefined {
  return problemas
    .map((problema, posicao) => erroDoProblema(problema, problemas.slice(0, posicao)))
    .find((erro) => erro !== undefined);
}

function ehPontoGpsValido({ latitude, longitude, precisaoEmMetros }: PontoGps): boolean {
  return (
    Math.abs(latitude) <= LATITUDE_MAXIMA &&
    Math.abs(longitude) <= LONGITUDE_MAXIMA &&
    Number.isFinite(precisaoEmMetros) &&
    precisaoEmMetros > 0
  );
}

function observacaoDe(informada: string | undefined): Resultado<string | null, ErroDosDetalhesDoCocho> {
  const observacao = informada?.trim() ?? '';
  if (observacao.length > MAXIMO_DA_OBSERVACAO) {
    return falha({ codigo: 'observacao_longa_demais', maximo: MAXIMO_DA_OBSERVACAO });
  }
  return sucesso(observacao === '' ? null : observacao);
}

export function criarDetalhesDoCocho(
  informado: DetalhesDoCochoInformados,
): Resultado<DetalhesDoCocho, ErroDosDetalhesDoCocho> {
  const problemas = informado.problemas ?? [];
  const erro = erroDosProblemas(problemas);
  if (erro !== undefined) return falha(erro);
  const observacao = observacaoDe(informado.observacao);
  if (!observacao.ok) return observacao;
  const local = informado.local ?? null;
  if (local !== null && !ehPontoGpsValido(local)) return falha({ codigo: 'ponto_gps_invalido' });
  return sucesso({ problemas, observacao: observacao.valor, local });
}

export function diferencaDaInstrucao(
  lancados: Sacos,
  instrucao: Sacos | SemPesoDoSaco | SemPlano,
): DiferencaDaInstrucao {
  if (typeof instrucao !== 'number') return { tipo: 'sem_instrucao' };
  return { tipo: 'diferenca', sacos: lancados - instrucao };
}
