import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { AcaoDoCampo } from './pacoteDoCampo.ts';

export function acoesVisiveis(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
  acoes: ReadonlyArray<AcaoDoCampo>,
): ReadonlyArray<AcaoDoCampo> {
  const vinculo = usuario.vinculos.find((item) => item.fazendaId === fazendaId);
  if (vinculo === undefined) return [];
  if (vinculo.papel !== 'usuario_fazenda') return acoes;
  if (vinculo.perfil === 'admin' || vinculo.perfil === 'gerente') return acoes;
  if (vinculo.perfil === 'capataz') {
    return acoes.filter(
      ({ responsavelId, retiroId }) =>
        responsavelId === usuario.id ||
        (retiroId !== undefined && retiroId !== null && vinculo.retiros.includes(retiroId)),
    );
  }
  return acoes.filter(({ responsavelId }) => responsavelId === usuario.id);
}
