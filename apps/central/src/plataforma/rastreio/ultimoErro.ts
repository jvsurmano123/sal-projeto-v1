import type { RastreadorDeErros } from '@central/aplicacao';

const TAMANHO_DO_RESUMO = 160;

export type GuardaDoUltimoErro = {
  readonly guardar: (resumo: string) => void;
  readonly ler: () => string | null;
};

export function resumoDoErro(erro: unknown): string {
  if (erro instanceof Error) {
    const linha = erro.message.split('\n')[0] ?? '';
    return `${erro.name}: ${linha}`.slice(0, TAMANHO_DO_RESUMO);
  }
  if (typeof erro === 'string') return (erro.split('\n')[0] ?? '').slice(0, TAMANHO_DO_RESUMO);
  return 'Erro sem mensagem';
}

export function criarGuardaDoUltimoErro(): GuardaDoUltimoErro {
  let ultimo: string | null = null;
  return {
    guardar: (resumo) => {
      ultimo = resumo;
    },
    ler: () => ultimo,
  };
}

export const ultimoErroDoAparelho = criarGuardaDoUltimoErro();

export function comGuardaDoUltimoErro(rastreio: RastreadorDeErros, guarda: GuardaDoUltimoErro): RastreadorDeErros {
  return {
    capturar: async (erro, contexto) => {
      const resumo = resumoDoErro(erro);
      guarda.guardar(resumo);
      const codigo = await rastreio.capturar(erro, contexto);
      if (codigo !== undefined && guarda.ler() === resumo) guarda.guardar(`${codigo} · ${resumo}`);
      return codigo;
    },
  };
}
