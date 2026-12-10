import type { LeitorDaCarteira, LeitorDePapeisNaEquipeMaxima, LeitorDoUsuarioParaAutorizar } from '@central/aplicacao';
import { sucesso, type PapelDaMaxima, type PapelNaEquipeMaxima, type VinculoComAFazenda } from '@central/dominio';

const VINCULO_DO_PAPEL: Readonly<Partial<Record<PapelNaEquipeMaxima, PapelDaMaxima>>> = {
  consultor: 'consultor_responsavel',
  gestor: 'gestor_regiao',
  diretoria: 'diretoria',
  diretoria_tecnica: 'diretoria_tecnica',
};

function vinculosDosPapeis(
  papeis: ReadonlyArray<PapelNaEquipeMaxima>,
  fazendaIds: ReadonlyArray<string>,
): ReadonlyArray<VinculoComAFazenda> {
  return papeis.flatMap((papel) => {
    const vinculo = VINCULO_DO_PAPEL[papel];
    return vinculo === undefined ? [] : fazendaIds.map((fazendaId) => ({ papel: vinculo, fazendaId }));
  });
}

export function criarLeitorDoUsuarioPelaCarteira(dependencias: {
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
  readonly carteira: LeitorDaCarteira;
}): LeitorDoUsuarioParaAutorizar {
  return {
    lerUsuario: async (usuarioId) => {
      const papeis = await dependencias.papeis.lerPapeisAtivos(usuarioId);
      if (!papeis.ok) return papeis;
      const fazendas = await dependencias.carteira.lerFazendasComVinculo(usuarioId);
      if (!fazendas.ok) return fazendas;
      const fazendaIds = fazendas.valor.filter((fazenda) => fazenda.ativa).map((fazenda) => fazenda.fazendaId);
      return sucesso({
        id: usuarioId,
        vinculos: vinculosDosPapeis(papeis.valor, fazendaIds),
        equipeMaxima: papeis.valor,
      });
    },
  };
}
