import { ehMesDoAno } from '../compartilhado/mesDoAno.ts';
import { ehPositivo } from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export const VERSAO_REGRA_DO_CALENDARIO_SANITARIO = 1;

export const UNIDADES_DA_DOSE_SANITARIA = ['ml', 'g', 'dose'] as const;

export type UnidadeDaDoseSanitaria = (typeof UNIDADES_DA_DOSE_SANITARIA)[number];

export type ItemInformadoDoCalendarioSanitario = {
  readonly categoriaId: string;
  readonly mes: number;
  readonly produtoId: string;
  readonly dose: number;
  readonly unidadeDose: UnidadeDaDoseSanitaria;
  readonly obrigatorio: boolean;
};

export type CalendarioSanitarioInformado = { readonly itens: ReadonlyArray<ItemInformadoDoCalendarioSanitario> };

export type CadastroDoCalendarioSanitario = {
  readonly categorias: ReadonlyArray<string>;
  readonly produtosSanitarios: ReadonlyArray<string>;
};

type NoCampo = { readonly campo: string };

export type ErroDoCalendarioSanitario =
  | ({ readonly codigo: 'mes_do_ano_invalido'; readonly informado: number } & NoCampo)
  | ({ readonly codigo: 'dose_invalida'; readonly informado: number } & NoCampo)
  | ({ readonly codigo: 'unidade_da_dose_invalida'; readonly informado: string } & NoCampo)
  | ({ readonly codigo: 'item_repetido' } & NoCampo)
  | ({ readonly codigo: 'categoria_fora_do_padrao'; readonly categoriaId: string } & NoCampo)
  | ({ readonly codigo: 'produto_sanitario_fora_da_fazenda'; readonly produtoId: string } & NoCampo);

function ehUnidadeDaDose(unidade: string): boolean {
  return UNIDADES_DA_DOSE_SANITARIA.some((conhecida) => conhecida === unidade);
}

function chaveDoItem({ categoriaId, mes, produtoId }: ItemInformadoDoCalendarioSanitario): string {
  return `${categoriaId}|${String(mes)}|${produtoId}`;
}

function erroDoFormato(item: ItemInformadoDoCalendarioSanitario, campo: string): ErroDoCalendarioSanitario | undefined {
  if (!ehMesDoAno(item.mes)) return { codigo: 'mes_do_ano_invalido', campo: `${campo}.mes`, informado: item.mes };
  if (!ehPositivo(item.dose)) return { codigo: 'dose_invalida', campo: `${campo}.dose`, informado: item.dose };
  if (!ehUnidadeDaDose(item.unidadeDose)) {
    return { codigo: 'unidade_da_dose_invalida', campo: `${campo}.unidadeDose`, informado: item.unidadeDose };
  }
  return undefined;
}

function erroDoCadastro(
  item: ItemInformadoDoCalendarioSanitario,
  campo: string,
  cadastro: CadastroDoCalendarioSanitario,
): ErroDoCalendarioSanitario | undefined {
  if (!cadastro.categorias.includes(item.categoriaId)) {
    return { codigo: 'categoria_fora_do_padrao', campo: `${campo}.categoriaId`, categoriaId: item.categoriaId };
  }
  if (!cadastro.produtosSanitarios.includes(item.produtoId)) {
    return { codigo: 'produto_sanitario_fora_da_fazenda', campo: `${campo}.produtoId`, produtoId: item.produtoId };
  }
  return undefined;
}

export function validarCalendarioSanitario(
  calendario: CalendarioSanitarioInformado,
  cadastro: CadastroDoCalendarioSanitario,
): Resultado<CalendarioSanitarioInformado, ErroDoCalendarioSanitario> {
  const vistos = new Set<string>();
  for (const [indice, item] of calendario.itens.entries()) {
    const campo = `itens.${String(indice)}`;
    const erro = erroDoFormato(item, campo) ?? erroDoCadastro(item, campo, cadastro);
    if (erro !== undefined) return falha(erro);
    if (vistos.has(chaveDoItem(item))) return falha({ codigo: 'item_repetido', campo });
    vistos.add(chaveDoItem(item));
  }
  return sucesso(calendario);
}
