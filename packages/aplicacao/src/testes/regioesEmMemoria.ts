import { falha, sucesso } from '@central/dominio';
import type { RepositorioDeRegioes } from '../equipe-maxima/portas.ts';

export type GravacaoDeRegiaoEmMemoria = {
  readonly tipo: 'criar' | 'renomear';
  readonly autorId: string;
  readonly id: string;
  readonly nome: string;
};

export type RegioesEmMemoria = RepositorioDeRegioes & {
  readonly nomes: Map<string, string>;
  readonly gravados: GravacaoDeRegiaoEmMemoria[];
};

function nomeRepetido(nomes: Map<string, string>, id: string, nome: string): boolean {
  return [...nomes].some(([outro, existente]) => outro !== id && existente.toLowerCase() === nome.toLowerCase());
}

export function criarRegioesEmMemoria(iniciais: ReadonlyArray<[string, string]> = []): RegioesEmMemoria {
  const nomes = new Map(iniciais);
  const gravados: GravacaoDeRegiaoEmMemoria[] = [];
  return {
    nomes,
    gravados,
    criar: (autorId, id, nome) => {
      if (nomes.has(id) || nomeRepetido(nomes, id, nome))
        return Promise.resolve(falha({ codigo: 'registro_recusado' }));
      nomes.set(id, nome);
      gravados.push({ tipo: 'criar', autorId, id, nome });
      return Promise.resolve(sucesso(null));
    },
    renomear: (autorId, id, nome) => {
      if (!nomes.has(id)) return Promise.resolve(falha({ codigo: 'registro_nao_encontrado' }));
      if (nomeRepetido(nomes, id, nome)) return Promise.resolve(falha({ codigo: 'registro_recusado' }));
      nomes.set(id, nome);
      gravados.push({ tipo: 'renomear', autorId, id, nome });
      return Promise.resolve(sucesso(null));
    },
  };
}
