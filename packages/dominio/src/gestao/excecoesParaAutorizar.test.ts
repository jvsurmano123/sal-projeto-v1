import { describe, expect, it } from 'vitest';
import {
  autorizar,
  type ExcecoesDoUsuario,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
} from '../autorizacao/autorizar.ts';
import { PERMISSOES_DA_FAZENDA, type ExcecaoDePermissao } from './equipe.ts';
import { excecoesParaAutorizar } from './excecoesParaAutorizar.ts';

const FAZENDA = { id: 'fazenda-boa-vista' };
const RETIRO = 'retiro-norte';

function daFazenda(perfil: PerfilDaFazenda, excecoes?: ExcecoesDoUsuario): UsuarioParaAutorizar {
  return {
    id: 'ana',
    vinculos: [
      {
        papel: 'usuario_fazenda',
        fazendaId: FAZENDA.id,
        perfil,
        retiros: [RETIRO],
        ...(excecoes === undefined ? {} : { excecoes }),
      },
    ],
    equipeMaxima: [],
  };
}

function excecoesDe(
  permissao: (typeof PERMISSOES_DA_FAZENDA)[number],
  estado: 'liga' | 'desliga',
): ExcecaoDePermissao[] {
  return [{ permissao, estado }];
}

describe('D-716 · D-053 · a exceção gravada pela equipe vale para a ação da matriz', () => {
  it('traduz cada permissão da tela para a ação que ela governa', () => {
    const todas = excecoesParaAutorizar(PERMISSOES_DA_FAZENDA.map((permissao) => ({ permissao, estado: 'liga' })));

    expect(todas).toEqual({
      ver_pbc_e_entregas: 'liga',
      ver_valores_em_reais: 'liga',
      aprovar: 'liga',
      lancar_distribuicao: 'liga',
      lancar_rebanho: 'liga',
      lancar_pasto_e_chuva: 'liga',
      dar_baixa_sanitaria: 'liga',
      dar_baixa_de_tratos: 'liga',
      lancar_batida: 'liga',
      lancar_entrada_e_baixa_de_insumo: 'liga',
    });
  });

  it('desligar a distribuição de quem lança por padrão recusa com o motivo da exceção', () => {
    const capataz = daFazenda('capataz', excecoesParaAutorizar(excecoesDe('lancar_cocho', 'desliga')));

    expect(autorizar(capataz, { tipo: 'lancar_distribuicao', retiroId: RETIRO }, FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_desligada_para_o_usuario', acao: 'lancar_distribuicao', fazendaId: FAZENDA.id },
    });
  });

  it('D-053 · desligar a distribuição também recusa a distribuição retroativa do admin', () => {
    const admin = daFazenda('admin', excecoesParaAutorizar(excecoesDe('lancar_cocho', 'desliga')));

    expect(autorizar(admin, { tipo: 'lancar_distribuicao_retroativa' }, FAZENDA)).toEqual({
      ok: false,
      erro: {
        codigo: 'acao_desligada_para_o_usuario',
        acao: 'lancar_distribuicao_retroativa',
        fazendaId: FAZENDA.id,
      },
    });
  });

  it('D-053 · ligar a distribuição não concede a retroativa a quem não a tem na matriz', () => {
    const capataz = daFazenda('capataz', excecoesParaAutorizar(excecoesDe('lancar_cocho', 'liga')));

    expect(autorizar(capataz, { tipo: 'lancar_distribuicao', retiroId: RETIRO }, FAZENDA).ok).toBe(true);
    expect(autorizar(capataz, { tipo: 'lancar_distribuicao_retroativa' }, FAZENDA).ok).toBe(false);
  });

  it('ligar a batida de quem não lança por padrão libera a ação', () => {
    const vaqueiro = daFazenda('vaqueiro', excecoesParaAutorizar(excecoesDe('lancar_batida', 'liga')));

    expect(autorizar(vaqueiro, { tipo: 'lancar_batida' }, FAZENDA).ok).toBe(true);
  });

  it('desligar a batida de um suplementador não mexe no resto do perfil', () => {
    const suplementador = daFazenda('suplementador', excecoesParaAutorizar(excecoesDe('lancar_batida', 'desliga')));

    expect(autorizar(suplementador, { tipo: 'lancar_batida' }, FAZENDA).ok).toBe(false);
    expect(autorizar(suplementador, { tipo: 'lancar_entrada_e_baixa_de_insumo' }, FAZENDA).ok).toBe(true);
  });

  it('sem exceção nenhuma o vínculo segue a matriz do perfil', () => {
    expect(excecoesParaAutorizar([])).toEqual({});
    expect(autorizar(daFazenda('vaqueiro'), { tipo: 'lancar_distribuicao', retiroId: RETIRO }, FAZENDA).ok).toBe(false);
  });
});
