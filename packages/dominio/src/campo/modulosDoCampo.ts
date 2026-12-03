import { autorizar, type AcaoNaFazenda, type UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';

export type ModuloDoCampo =
  'distribuicao' | 'batida' | 'estoque' | 'rebanho' | 'pasto' | 'sanitario' | 'tratos' | 'acoes';

export const MODULOS_DO_CAMPO: ReadonlyArray<ModuloDoCampo> = [
  'distribuicao',
  'batida',
  'estoque',
  'rebanho',
  'pasto',
  'sanitario',
  'tratos',
  'acoes',
];

function acoesDoModulo(modulo: ModuloDoCampo, retiroId: string, usuarioId: string): ReadonlyArray<AcaoNaFazenda> {
  switch (modulo) {
    case 'distribuicao':
      return [{ tipo: 'lancar_distribuicao', retiroId }];
    case 'batida':
      return [{ tipo: 'lancar_batida' }];
    case 'estoque':
      return [{ tipo: 'lancar_entrada_e_baixa_de_insumo' }, { tipo: 'ajustar_estoque' }];
    case 'rebanho':
      return [{ tipo: 'lancar_rebanho', retiroId }];
    case 'pasto':
      return [{ tipo: 'lancar_pasto_e_chuva', retiroId }];
    case 'sanitario':
      return [{ tipo: 'dar_baixa_sanitaria', retiroId }];
    case 'tratos':
      return [{ tipo: 'dar_baixa_de_tratos', retiroId }];
    case 'acoes':
      return [{ tipo: 'marcar_acao_como_feita', responsavelId: usuarioId }];
  }
}

export function modulosDoCampo(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
  retiros: ReadonlyArray<{ readonly id: string }>,
): ReadonlyArray<ModuloDoCampo> {
  const fazenda = { id: fazendaId };
  return MODULOS_DO_CAMPO.filter((modulo) =>
    retiros.some(({ id }) =>
      acoesDoModulo(modulo, id, usuario.id).some((acao) => autorizar(usuario, acao, fazenda).ok),
    ),
  );
}

export function retirosDoUsuario(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
  retiros: ReadonlyArray<{ readonly id: string }>,
): ReadonlyArray<string> {
  return retiros
    .filter(({ id }) => autorizar(usuario, { tipo: 'lancar_distribuicao', retiroId: id }, { id: fazendaId }).ok)
    .map(({ id }) => id);
}
