import { autorizar, type AcaoNaFazenda, type UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';

export type ModuloDoCampo =
  'distribuicao' | 'batida' | 'estoque' | 'rebanho' | 'pasto' | 'sanitario' | 'tratos' | 'acoes' | 'visita';

export const MODULOS_DO_CAMPO: ReadonlyArray<ModuloDoCampo> = [
  'distribuicao',
  'batida',
  'estoque',
  'rebanho',
  'pasto',
  'sanitario',
  'tratos',
  'acoes',
  'visita',
];

const MODULOS_SEM_RETIRO: ReadonlyArray<ModuloDoCampo> = ['visita'];

type AcoesDoModulo = (retiroId: string, usuarioId: string) => ReadonlyArray<AcaoNaFazenda>;

const ACOES_DO_MODULO: Readonly<Record<ModuloDoCampo, AcoesDoModulo>> = {
  distribuicao: (retiroId) => [{ tipo: 'lancar_distribuicao', retiroId }],
  batida: () => [{ tipo: 'lancar_batida' }],
  estoque: () => [{ tipo: 'lancar_entrada_e_baixa_de_insumo' }, { tipo: 'ajustar_estoque' }],
  rebanho: (retiroId) => [{ tipo: 'lancar_rebanho', retiroId }],
  pasto: (retiroId) => [{ tipo: 'lancar_pasto_e_chuva', retiroId }],
  sanitario: (retiroId) => [{ tipo: 'dar_baixa_sanitaria', retiroId }],
  tratos: (retiroId) => [{ tipo: 'dar_baixa_de_tratos', retiroId }],
  acoes: (_retiroId, usuarioId) => [{ tipo: 'marcar_acao_como_feita', responsavelId: usuarioId }],
  visita: () => [{ tipo: 'visitar_fazenda' }],
};

export function modulosDoCampo(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
  retiros: ReadonlyArray<{ readonly id: string }>,
): ReadonlyArray<ModuloDoCampo> {
  const fazenda = { id: fazendaId };
  const pode = (modulo: ModuloDoCampo, retiroId: string) =>
    ACOES_DO_MODULO[modulo](retiroId, usuario.id).some((acao) => autorizar(usuario, acao, fazenda).ok);
  return MODULOS_DO_CAMPO.filter((modulo) =>
    MODULOS_SEM_RETIRO.includes(modulo) ? pode(modulo, '') : retiros.some(({ id }) => pode(modulo, id)),
  );
}

export function retirosDoUsuario(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
  retiros: ReadonlyArray<{ readonly id: string }>,
): ReadonlyArray<string> {
  return retiros
    .filter(({ id }) =>
      MODULOS_DO_CAMPO.some((modulo) =>
        ACOES_DO_MODULO[modulo](id, usuario.id).some(
          (acao) => 'retiroId' in acao && autorizar(usuario, acao, { id: fazendaId }).ok,
        ),
      ),
    )
    .map(({ id }) => id);
}
