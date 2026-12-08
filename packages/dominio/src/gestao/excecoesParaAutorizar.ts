import type { ExcecoesDoUsuario, TipoDeAcao } from '../autorizacao/autorizar.ts';
import type { ExcecaoDePermissao, PermissaoDaFazenda } from './equipe.ts';

const ACOES_DA_PERMISSAO: Readonly<Record<PermissaoDaFazenda, ReadonlyArray<TipoDeAcao>>> = {
  ver_pbc: ['ver_pbc_e_entregas'],
  ver_valores: ['ver_valores_em_reais'],
  aprovar: ['aprovar'],
  lancar_cocho: ['lancar_distribuicao'],
  lancar_rebanho: ['lancar_rebanho'],
  lancar_pasto: ['lancar_pasto_e_chuva'],
  lancar_sanitario: ['dar_baixa_sanitaria'],
  lancar_tratos: ['dar_baixa_de_tratos'],
  lancar_batida: ['lancar_batida'],
  lancar_insumo: ['lancar_entrada_e_baixa_de_insumo'],
};

export function excecoesParaAutorizar(excecoes: ReadonlyArray<ExcecaoDePermissao>): ExcecoesDoUsuario {
  const porAcao: Partial<Record<TipoDeAcao, 'liga' | 'desliga'>> = {};
  for (const { permissao, estado } of excecoes) {
    for (const acao of ACOES_DA_PERMISSAO[permissao]) porAcao[acao] = estado;
    if (permissao === 'lancar_cocho' && estado === 'desliga') porAcao.lancar_distribuicao_retroativa = 'desliga';
  }
  return porAcao;
}
