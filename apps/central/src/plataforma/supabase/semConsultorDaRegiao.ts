type LinhasDaEquipeDaRegiao = {
  readonly equipe: ReadonlyArray<{ readonly usuario_id: string; readonly papel: string; readonly ativo: boolean }>;
  readonly usuarios: ReadonlyArray<{ readonly id: string; readonly ativo: boolean }>;
};

export function usuarioDaEquipeDesativado(linhas: LinhasDaEquipeDaRegiao, id: string) {
  return linhas.usuarios.some((usuario) => usuario.id === id && !usuario.ativo);
}

function consultorSemAcesso(linhas: LinhasDaEquipeDaRegiao, id: string) {
  const lugares = linhas.equipe.filter(({ usuario_id }) => usuario_id === id);
  const visivel = lugares.length > 0 || linhas.usuarios.some((usuario) => usuario.id === id);
  if (!visivel) return false;
  if (usuarioDaEquipeDesativado(linhas, id)) return true;
  return lugares.length > 0 && !lugares.some(({ papel, ativo }) => ativo && papel === 'consultor');
}

export function clienteSemConsultor(linhas: LinhasDaEquipeDaRegiao, consultorId: string | undefined) {
  return consultorId === undefined || consultorSemAcesso(linhas, consultorId);
}
