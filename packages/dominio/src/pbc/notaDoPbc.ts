import type { PapelDaMaxima, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export const VISIBILIDADES_DA_NOTA_DO_PBC = ['publica', 'privada'] as const;

export const TAMANHO_MAXIMO_DA_NOTA_DO_PBC = 2000;

export const TAMANHO_MAXIMO_DO_INDICADOR_DA_NOTA_DO_PBC = 120;

export type VisibilidadeDaNotaDoPbc = (typeof VISIBILIDADES_DA_NOTA_DO_PBC)[number];

export type NotaDoPbcInformada = {
  readonly texto: string;
  readonly indicador: string | null;
  readonly visibilidade: string;
};

export type NotaDoPbcValida = {
  readonly texto: string;
  readonly indicador: string | null;
  readonly visibilidade: VisibilidadeDaNotaDoPbc;
};

export type RecusaDaNotaDoPbc =
  | { readonly codigo: 'sem_vinculo_com_a_fazenda'; readonly fazendaId: string }
  | { readonly codigo: 'acao_fora_do_perfil'; readonly fazendaId: string };

export type NotaDoPbcInvalida = {
  readonly codigo: 'nota_do_pbc_invalida';
  readonly campo: 'texto' | 'indicador' | 'visibilidade';
};

const PAPEIS_QUE_ESCREVEM_NOTA_DO_PBC: ReadonlyArray<PapelDaMaxima> = [
  'consultor_responsavel',
  'consultor_secundario',
  'gestor_regiao',
  'diretoria',
  'diretoria_tecnica',
];

function ehPapelQueEscreve(papel: string): boolean {
  return PAPEIS_QUE_ESCREVEM_NOTA_DO_PBC.some((permitido) => permitido === papel);
}

export function autorizarNotaDoPbc(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
): Resultado<{ readonly fazendaId: string }, RecusaDaNotaDoPbc> {
  const vinculos = usuario.vinculos.filter((vinculo) => vinculo.fazendaId === fazendaId);
  if (vinculos.length === 0) return falha({ codigo: 'sem_vinculo_com_a_fazenda', fazendaId });
  if (!vinculos.some((vinculo) => ehPapelQueEscreve(vinculo.papel))) {
    return falha({ codigo: 'acao_fora_do_perfil', fazendaId });
  }
  return sucesso({ fazendaId });
}

function ehVisibilidade(valor: string): valor is VisibilidadeDaNotaDoPbc {
  return VISIBILIDADES_DA_NOTA_DO_PBC.some((visibilidade) => visibilidade === valor);
}

export function validarNotaDoPbc(nota: NotaDoPbcInformada): Resultado<NotaDoPbcValida, NotaDoPbcInvalida> {
  const texto = nota.texto.trim();
  if (texto === '' || texto.length > TAMANHO_MAXIMO_DA_NOTA_DO_PBC) {
    return falha({ codigo: 'nota_do_pbc_invalida', campo: 'texto' });
  }
  const indicador = nota.indicador === null || nota.indicador.trim() === '' ? null : nota.indicador.trim();
  if (indicador !== null && indicador.length > TAMANHO_MAXIMO_DO_INDICADOR_DA_NOTA_DO_PBC) {
    return falha({ codigo: 'nota_do_pbc_invalida', campo: 'indicador' });
  }
  if (!ehVisibilidade(nota.visibilidade)) return falha({ codigo: 'nota_do_pbc_invalida', campo: 'visibilidade' });
  return sucesso({ texto, indicador, visibilidade: nota.visibilidade });
}
