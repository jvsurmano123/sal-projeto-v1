import type { PapelNaEquipeMaxima } from '@central/dominio';
import type { PessoaDaEquipeMaxima, PessoasDaEquipeMaximaDeExemplo, RegiaoDaEquipeMaxima } from '../tipos.ts';

export const PAPEIS_DA_EQUIPE_MAXIMA: ReadonlyArray<PapelNaEquipeMaxima> = [
  'consultor',
  'gestor',
  'diretoria',
  'diretoria_tecnica',
  'suporte',
];

export const ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA: Readonly<Record<PapelNaEquipeMaxima, string>> = {
  consultor: 'Consultor',
  gestor: 'Gestor',
  diretoria: 'Diretoria',
  diretoria_tecnica: 'Diretoria técnica',
  suporte: 'Suporte',
};

export type AcoesDoMembroDaEquipeMaxima = {
  readonly trocarPapel: boolean;
  readonly trocarRegiao: boolean;
  readonly desativar: boolean;
  readonly reativar: boolean;
};

const NENHUMA_ACAO: AcoesDoMembroDaEquipeMaxima = {
  trocarPapel: false,
  trocarRegiao: false,
  desativar: false,
  reativar: false,
};

export function papelDaEquipeMaximaPedeRegiao(papel: PapelNaEquipeMaxima): boolean {
  return papel === 'consultor' || papel === 'gestor';
}

function alcancaOMembro(equipe: PessoasDaEquipeMaximaDeExemplo, pessoa: PessoaDaEquipeMaxima): boolean {
  if (pessoa.usuarioId === equipe.eu) return false;
  if (equipe.alcance === 'diretoria') return true;
  if (equipe.alcance !== 'gestor' || pessoa.papel !== 'consultor' || pessoa.regiaoId === null) return false;
  return equipe.regioesQueGerencio.includes(pessoa.regiaoId);
}

export function regioesDeDestinoNaEquipeMaxima(
  equipe: PessoasDaEquipeMaximaDeExemplo,
  pessoa: PessoaDaEquipeMaxima,
): ReadonlyArray<RegiaoDaEquipeMaxima> {
  const permitidas =
    equipe.alcance === 'diretoria'
      ? equipe.regioes
      : equipe.regioes.filter(({ id }) => equipe.regioesQueGerencio.includes(id));
  return permitidas.filter(({ id }) => id !== pessoa.regiaoId);
}

export function acoesDoMembroDaEquipeMaxima(
  equipe: PessoasDaEquipeMaximaDeExemplo,
  pessoa: PessoaDaEquipeMaxima,
): AcoesDoMembroDaEquipeMaxima {
  if (!alcancaOMembro(equipe, pessoa)) return NENHUMA_ACAO;
  return {
    trocarPapel: equipe.alcance === 'diretoria' && pessoa.ativo,
    trocarRegiao:
      pessoa.ativo &&
      papelDaEquipeMaximaPedeRegiao(pessoa.papel) &&
      regioesDeDestinoNaEquipeMaxima(equipe, pessoa).length > 0,
    desativar: pessoa.ativo,
    reativar: !pessoa.ativo,
  };
}

export function impactoDaDesativacaoNaEquipeMaxima(pessoa: PessoaDaEquipeMaxima): string {
  if (pessoa.clientes === 0) return 'O acesso é cortado agora. Nenhum cliente na carteira.';
  const destino = pessoa.regiaoTemGestor ? 'o gestor da região' : 'a diretoria';
  const clientes = pessoa.clientes === 1 ? '1 cliente vai' : `Os ${String(pessoa.clientes)} clientes vão`;
  return `O acesso é cortado agora. ${clientes} para ${destino}.`;
}
