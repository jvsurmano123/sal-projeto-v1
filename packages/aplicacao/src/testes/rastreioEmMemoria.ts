import type { ContextoDoErro, RastreadorDeErros } from '../compartilhado/portas.ts';

export type ErroRastreado = {
  readonly erro: unknown;
  readonly contexto: ContextoDoErro | undefined;
};

export type RastreadorEmMemoria = RastreadorDeErros & { readonly erros: ReadonlyArray<ErroRastreado> };

export function criarRastreadorEmMemoria(): RastreadorEmMemoria {
  const erros: ErroRastreado[] = [];
  const capturar: RastreadorDeErros['capturar'] = (erro, contexto) => {
    erros.push({ erro, contexto });
    return Promise.resolve(undefined);
  };
  return { erros, capturar };
}
