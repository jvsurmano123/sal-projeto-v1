import { errosDaEntradaInvalida, type EsquemaDeEntrada } from '@central/contratos';
import {
  falha,
  podeAbrirArea,
  podeAbrirAreaDaFazenda,
  type AreaDaFazenda,
  type AreaDaMaxima,
  type Resultado,
  type UsuarioParaAutorizar,
  type VinculoComAFazenda,
} from '@central/dominio';
import { z } from 'zod';
import type { UsuarioAutenticado } from '../_compartilhado/autenticacao.ts';
import type { Registrador } from '../_compartilhado/log.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { FalhaNaFuncao } from '../_compartilhado/resposta.ts';

export type ContextoDoAgente = {
  readonly usuario: UsuarioAutenticado;
  readonly autor: UsuarioParaAutorizar;
  readonly token: string;
  readonly log: Registrador;
  readonly gerarId: () => string;
};

export type Visibilidade = (autor: UsuarioParaAutorizar) => boolean;

export type EsquemaJson = {
  readonly type: 'object';
  readonly properties: Record<string, object>;
  readonly required?: string[];
  readonly [chave: string]: unknown;
};

export type FerramentaDoAgente = {
  readonly nome: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly leitura: boolean;
  readonly destrutiva: boolean;
  readonly visivel: Visibilidade;
  readonly esquemaJson: EsquemaJson;
  readonly executar: (entrada: unknown, contexto: ContextoDoAgente) => Promise<Resultado<unknown, FalhaNaFuncao>>;
};

export type DescricaoDaFerramenta = {
  readonly nome: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly leitura?: boolean;
  readonly destrutiva?: boolean;
  readonly visivel: Visibilidade;
};

type Executar<Entrada> = (entrada: Entrada, contexto: ContextoDoAgente) => Promise<Resultado<unknown, FalhaNaFuncao>>;

const CHAVE_DE_IDEMPOTENCIA = 'chave';

function ehObjeto(valor: unknown): valor is object {
  return typeof valor === 'object' && valor !== null;
}

function propriedadesDe(esquemaJson: Record<string, unknown>): Record<string, object> {
  const propriedades = esquemaJson['properties'];
  if (!ehObjeto(propriedades)) return {};
  return Object.fromEntries(Object.entries(propriedades).filter((par): par is [string, object] => ehObjeto(par[1])));
}

function obrigatoriosDe(esquemaJson: Record<string, unknown>): string[] {
  const obrigatorios = esquemaJson['required'];
  return Array.isArray(obrigatorios) ? obrigatorios.filter((item): item is string => typeof item === 'string') : [];
}

export function esquemaJsonDaEntrada(esquema: z.ZodType): EsquemaJson {
  const gerado = z.toJSONSchema(esquema, { io: 'input', unrepresentable: 'any' });
  const propriedades = propriedadesDe(gerado);
  const obrigatorios = obrigatoriosDe(gerado).filter((nome) => nome !== CHAVE_DE_IDEMPOTENCIA);
  const chave = propriedades[CHAVE_DE_IDEMPOTENCIA];
  if (chave !== undefined) {
    propriedades[CHAVE_DE_IDEMPOTENCIA] = {
      ...chave,
      description:
        'Chave de idempotência (UUID). Se faltar, o servidor gera uma; repita a mesma para não gravar duas vezes.',
    };
  }
  const resto = Object.fromEntries(Object.entries(gerado).filter(([nome]) => nome !== '$schema'));
  return {
    ...resto,
    type: 'object',
    properties: propriedades,
    ...(obrigatorios.length === 0 ? {} : { required: obrigatorios }),
  };
}

function comChave(entrada: unknown, esquemaJson: EsquemaJson, gerarId: () => string): unknown {
  if (typeof entrada !== 'object' || entrada === null || Array.isArray(entrada)) return entrada;
  if (!(CHAVE_DE_IDEMPOTENCIA in propriedadesDe(esquemaJson)) || CHAVE_DE_IDEMPOTENCIA in entrada) return entrada;
  return { ...entrada, [CHAVE_DE_IDEMPOTENCIA]: gerarId() };
}

export function criarFerramenta<Entrada>(
  descricao: DescricaoDaFerramenta,
  entrada: EsquemaDeEntrada<Entrada>,
  executar: Executar<Entrada>,
): FerramentaDoAgente {
  const esquemaJson = esquemaJsonDaEntrada(entrada);
  return {
    nome: descricao.nome,
    titulo: descricao.titulo,
    descricao: descricao.descricao,
    leitura: descricao.leitura ?? false,
    destrutiva: descricao.destrutiva ?? false,
    visivel: descricao.visivel,
    esquemaJson,
    executar: (bruta, contexto) => {
      const validacao = entrada.safeParse(comChave(bruta ?? {}, esquemaJson, contexto.gerarId));
      if (!validacao.success) {
        return Promise.resolve(falha({ tipo: 'entrada_invalida', erros: errosDaEntradaInvalida(validacao.error) }));
      }
      return executar(validacao.data, contexto);
    },
  };
}

export function daFuncao<Entrada, Saida>(
  descricao: DescricaoDaFerramenta,
  definicao: DefinicaoDaFuncao<Entrada, Saida>,
): FerramentaDoAgente {
  return criarFerramenta(descricao, definicao.entrada, (entrada, { usuario, log, token }) =>
    definicao.executar(entrada, { usuario, log, token }),
  );
}

function papelNaFazenda(vinculo: VinculoComAFazenda) {
  if (vinculo.papel === 'usuario_fazenda') return vinculo.perfil;
  return vinculo.papel === 'dono_cliente' ? 'dono_cliente' : undefined;
}

export const visivelPara = {
  todos: (): boolean => true,
  naFazenda:
    (area: AreaDaFazenda): Visibilidade =>
    (autor) =>
      autor.vinculos.some((vinculo) => {
        const papel = papelNaFazenda(vinculo);
        return papel !== undefined && podeAbrirAreaDaFazenda(papel, area);
      }),
  naMaxima:
    (area: AreaDaMaxima): Visibilidade =>
    (autor) =>
      podeAbrirArea(autor.equipeMaxima, area),
  algum:
    (...regras: ReadonlyArray<Visibilidade>): Visibilidade =>
    (autor) =>
      regras.some((regra) => regra(autor)),
};
