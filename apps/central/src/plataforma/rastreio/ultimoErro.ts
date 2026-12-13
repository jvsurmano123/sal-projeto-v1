import type { RastreadorDeErros } from '@central/aplicacao';
import { semSegredos } from '@central/dominio';

const TAMANHO_DO_RESUMO = 160;

export type GuardaDoUltimoErro = {
  readonly guardar: (resumo: string) => void;
  readonly ler: () => string | null;
};

function limitado(texto: string): string {
  return semSegredos(texto).slice(0, TAMANHO_DO_RESUMO);
}

function primeiraLinha(texto: string): string {
  return texto.split('\n')[0] ?? '';
}

export function resumoDoErro(erro: unknown): string {
  if (erro instanceof Error) return limitado(`${erro.name}: ${primeiraLinha(erro.message)}`);
  if (typeof erro === 'string') return limitado(primeiraLinha(erro));
  return 'Erro sem mensagem';
}

export function criarGuardaDoUltimoErro(): GuardaDoUltimoErro {
  let ultimo: string | null = null;
  return {
    guardar: (resumo) => {
      ultimo = limitado(resumo);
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
