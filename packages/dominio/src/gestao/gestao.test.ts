import type { Resultado } from '../compartilhado/resultado.ts';
import { describe, expect, it } from 'vitest';
import type { ExcecoesDoUsuario, PerfilDaFazenda, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { PapelDaMaxima } from '../autorizacao/matrizDePermissoes.ts';
import { decidirAcao, type AcaoDoPlano, type ComandoDaAcao } from './acao.ts';
import { decidirAlerta, type AlertaDaFazenda } from './alerta.ts';
import { decidirPedido, podeDecidirPedido, type PedidoDeAprovacao } from './aprovacao.ts';
import { decidirContrato, diasAteRenovar, estaPertoDeRenovar, type Contrato } from './contrato.ts';
import {
  decidirEquipe,
  excecoesQueValem,
  permissoesDoDono,
  permissoesEfetivas,
  type PessoaDaFazenda,
} from './equipe.ts';
import { decidirVisita, type Visita } from './visita.ts';

const FAZENDA = 'fazenda-1';
const AGORA = '2026-12-03T12:00:00.000Z';

function daFazenda(perfil: PerfilDaFazenda, id: string = perfil): UsuarioParaAutorizar {
  return { id, equipeMaxima: [], vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil, retiros: [] }] };
}

function daMaxima(papel: PapelDaMaxima, id: string = papel): UsuarioParaAutorizar {
  return { id, equipeMaxima: [], vinculos: [{ papel, fazendaId: FAZENDA }] };
}

function daFazendaComExcecoes(
  perfil: PerfilDaFazenda,
  excecoes: ExcecoesDoUsuario,
  id: string = `com-excecao-${perfil}`,
): UsuarioParaAutorizar {
  return {
    id,
    equipeMaxima: [],
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil, retiros: [], excecoes }],
  };
}

function donoDaFazenda(id = 'dono_cliente'): UsuarioParaAutorizar {
  return { id, equipeMaxima: [], vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }] };
}

const SEM_VINCULO: UsuarioParaAutorizar = { id: 'x', equipeMaxima: [], vinculos: [] };
const por = (autor: UsuarioParaAutorizar) => ({ autor, agora: AGORA });
const codigo = (resultado: Resultado<unknown, { readonly codigo: string }>) =>
  resultado.ok ? 'ok' : resultado.erro.codigo;

const ACAO: AcaoDoPlano = {
  id: 'a1',
  fazendaId: FAZENDA,
  versao: 1,
  titulo: 'Reformar cocho',
  detalhe: '',
  area: 'nutricao',
  prioridade: 'alta',
  origem: 'avulsa',
  origemId: null,
  retiroId: null,
  prazo: '2026-12-10',
  responsavelId: 'capataz',
  situacao: 'aberta',
  motivo: null,
  feitaPor: null,
  feitaEm: null,
  validadaPor: null,
  validadaEm: null,
  criadaPor: 'consultor_responsavel',
};

const FEITA: AcaoDoPlano = { ...ACAO, versao: 2, situacao: 'feita', feitaPor: 'capataz', feitaEm: AGORA };

describe('D-183 · plano de ação: a fazenda marca como feita e o consultor valida', () => {
  it.each([
    ['consultor responsável', daMaxima('consultor_responsavel'), 'ok'],
    ['consultor secundário', daMaxima('consultor_secundario'), 'ok'],
    ['dono', daFazenda('admin'), 'ok'],
    ['gerente', daFazenda('gerente'), 'ok'],
    ['capataz', daFazenda('capataz'), 'acao_fora_do_perfil'],
    ['gestor', daMaxima('gestor_regiao'), 'acao_fora_do_perfil'],
    ['pessoa de fora', SEM_VINCULO, 'sem_vinculo_com_a_fazenda'],
  ])('criar por %s: %s', (_nome, autor, esperado) => {
    expect(codigo(decidirAcao(null, { tipo: 'criar', acao: ACAO }, por(autor)))).toBe(esperado);
  });

  it.each([
    ['o responsável', daFazenda('capataz'), 'ok'],
    ['outro capataz', daFazenda('capataz', 'outro'), 'acao_fora_do_perfil'],
    ['o gerente', daFazenda('gerente'), 'ok'],
    ['quem só lê', daFazenda('leitura'), 'acao_fora_do_perfil'],
  ])('D-058 · marcar como feita por %s', (_nome, autor, esperado) => {
    expect(codigo(decidirAcao(ACAO, { tipo: 'marcar_feita' }, por(autor)))).toBe(esperado);
  });

  it('marcar como feita guarda quem e quando e avança a versão', () => {
    const decidida = decidirAcao(ACAO, { tipo: 'marcar_feita' }, por(daFazenda('capataz')));
    expect(decidida).toMatchObject({
      ok: true,
      valor: { situacao: 'feita', feitaPor: 'capataz', feitaEm: AGORA, versao: 2 },
    });
  });

  it('só o consultor valida e reabre, e reabrir pede motivo', () => {
    const consultor = por(daMaxima('consultor_responsavel'));
    expect(codigo(decidirAcao(FEITA, { tipo: 'validar' }, por(daFazenda('admin'))))).toBe('acao_fora_do_perfil');
    expect(decidirAcao(FEITA, { tipo: 'validar' }, consultor)).toMatchObject({ valor: { situacao: 'validada' } });
    expect(codigo(decidirAcao(FEITA, { tipo: 'reabrir', motivo: '  ' }, consultor))).toBe('motivo_obrigatorio');
    expect(decidirAcao(FEITA, { tipo: 'reabrir', motivo: ' refazer ' }, consultor)).toMatchObject({
      valor: { situacao: 'aberta', motivo: 'refazer', feitaPor: null },
    });
  });

  it.each<[string, AcaoDoPlano, ComandoDaAcao]>([
    ['validar o que não foi feito', ACAO, { tipo: 'validar' }],
    ['reabrir o que está aberto', ACAO, { tipo: 'reabrir', motivo: 'x' }],
    ['cancelar o que já foi feito', FEITA, { tipo: 'cancelar', motivo: 'x' }],
    ['marcar feita de novo', FEITA, { tipo: 'marcar_feita' }],
  ])('%s é recusado', (_nome, atual, comando) => {
    expect(codigo(decidirAcao(atual, comando, por(daMaxima('consultor_responsavel'))))).toBe('situacao_nao_permite');
  });

  it('cancelar uma ação aberta guarda o motivo', () => {
    const cancelada = decidirAcao(
      ACAO,
      { tipo: 'cancelar', motivo: 'duplicada' },
      por(daMaxima('consultor_responsavel')),
    );
    expect(cancelada).toMatchObject({ valor: { situacao: 'cancelada', motivo: 'duplicada' } });
  });

  it('quem é de fora não valida nem reabre, e ação inexistente é recusada', () => {
    expect(codigo(decidirAcao(FEITA, { tipo: 'validar' }, por(SEM_VINCULO)))).toBe('sem_vinculo_com_a_fazenda');
    expect(codigo(decidirAcao(FEITA, { tipo: 'reabrir', motivo: 'x' }, por(SEM_VINCULO)))).toBe(
      'sem_vinculo_com_a_fazenda',
    );
    expect(codigo(decidirAcao(null, { tipo: 'validar' }, por(SEM_VINCULO)))).toBe('registro_nao_encontrado');
  });
});

const ALERTA: AlertaDaFazenda = {
  id: 'al1',
  fazendaId: FAZENDA,
  versao: 1,
  tipo: 'acao_vencida',
  gravidade: 'critico',
  titulo: 'Ação vencida',
  detalhe: '',
  abertoEm: AGORA,
  situacao: 'aberto',
  justificativa: null,
  tratadoPor: null,
  tratadoEm: null,
};

describe('T-106 · alerta só é tratado pelo consultor e com justificativa', () => {
  const tratar = (autor: UsuarioParaAutorizar, justificativa: string, atual: AlertaDaFazenda | null = ALERTA) =>
    decidirAlerta(atual, { tipo: 'tratar', justificativa }, por(autor));

  it('tratar guarda a justificativa, quem e quando', () => {
    expect(tratar(daMaxima('consultor_responsavel'), ' raio ')).toMatchObject({
      valor: { situacao: 'tratado', justificativa: 'raio', tratadoPor: 'consultor_responsavel', tratadoEm: AGORA },
    });
  });

  it('recusas', () => {
    expect(codigo(tratar(daMaxima('consultor_responsavel'), ' '))).toBe('motivo_obrigatorio');
    expect(codigo(tratar(daFazenda('admin'), 'x'))).toBe('acao_fora_do_perfil');
    expect(codigo(tratar(daMaxima('consultor_responsavel'), 'x', null))).toBe('registro_nao_encontrado');
    expect(codigo(tratar(daMaxima('consultor_responsavel'), 'x', { ...ALERTA, situacao: 'fechado' }))).toBe(
      'situacao_nao_permite',
    );
  });
});

const VISITA: Visita = {
  id: 'v1',
  fazendaId: FAZENDA,
  versao: 1,
  consultorId: 'consultor_responsavel',
  dia: '2026-12-04',
  hora: '07:30',
  objetivo: 'Mensal',
  situacao: 'agendada',
  roteiro: [],
  kmInicial: null,
  kmFinal: null,
  checkinEm: null,
  checkoutEm: null,
  relatorio: '',
  motivo: null,
};

describe('T-102 · T-104 · visita: agendar, check-in, roteiro, check-out e relatório', () => {
  const consultor = por(daMaxima('consultor_responsavel'));

  it('segue o caminho inteiro e avança a versão a cada passo', () => {
    const agendada = decidirVisita(null, { tipo: 'agendar', visita: VISITA }, consultor);
    expect(agendada).toEqual({ ok: true, valor: VISITA });
    const dentro = decidirVisita(VISITA, { tipo: 'fazer_checkin', kmInicial: 100 }, consultor);
    expect(dentro).toMatchObject({ valor: { situacao: 'em_andamento', kmInicial: 100, checkinEm: AGORA, versao: 2 } });
    if (!dentro.ok) throw new Error('check-in recusado');
    const roteiro = [{ item: 'Cocho', resposta: 'ok' as const, observacao: '' }];
    expect(decidirVisita(dentro.valor, { tipo: 'salvar_roteiro', roteiro }, consultor)).toMatchObject({
      valor: { roteiro },
    });
    const fora = decidirVisita(dentro.valor, { tipo: 'fazer_checkout', kmFinal: 186 }, consultor);
    expect(fora).toMatchObject({ valor: { situacao: 'concluida', kmFinal: 186, checkoutEm: AGORA } });
    if (!fora.ok) throw new Error('check-out recusado');
    expect(decidirVisita(fora.valor, { tipo: 'salvar_relatorio', relatorio: 'ok' }, consultor)).toMatchObject({
      valor: { relatorio: 'ok', versao: 4 },
    });
  });

  it('km final menor que o inicial é recusado', () => {
    const dentro: Visita = { ...VISITA, situacao: 'em_andamento', kmInicial: 100, checkinEm: AGORA };
    expect(codigo(decidirVisita(dentro, { tipo: 'fazer_checkout', kmFinal: 99 }, consultor))).toBe(
      'km_final_menor_que_o_inicial',
    );
  });

  it('remarcar e cancelar só antes do check-in, e cancelar pede motivo', () => {
    expect(decidirVisita(VISITA, { tipo: 'remarcar', dia: '2026-12-05', hora: '08:00' }, consultor)).toMatchObject({
      valor: { dia: '2026-12-05', hora: '08:00' },
    });
    expect(codigo(decidirVisita(VISITA, { tipo: 'cancelar', motivo: '' }, consultor))).toBe('motivo_obrigatorio');
    expect(decidirVisita(VISITA, { tipo: 'cancelar', motivo: 'chuva' }, consultor)).toMatchObject({
      valor: { situacao: 'cancelada', motivo: 'chuva' },
    });
    expect(
      codigo(decidirVisita({ ...VISITA, situacao: 'concluida' }, { tipo: 'cancelar', motivo: 'x' }, consultor)),
    ).toBe('situacao_nao_permite');
  });

  it('gestor, fazenda e outro consultor não mexem na visita', () => {
    const agendar = { tipo: 'agendar', visita: VISITA } as const;
    expect(codigo(decidirVisita(null, agendar, por(daMaxima('gestor_regiao'))))).toBe('acao_fora_do_perfil');
    const checkin = { tipo: 'fazer_checkin', kmInicial: 1 } as const;
    expect(codigo(decidirVisita(VISITA, checkin, por(daFazenda('admin'))))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirVisita(VISITA, checkin, por(daMaxima('consultor_secundario'))))).toBe(
      'visita_de_outro_consultor',
    );
    expect(codigo(decidirVisita(null, checkin, consultor))).toBe('registro_nao_encontrado');
  });
});

const PEDIDO: PedidoDeAprovacao = {
  id: 'p1',
  fazendaId: FAZENDA,
  versao: 1,
  tipo: 'transferencia',
  titulo: '86 cabeças',
  detalhe: '',
  solicitanteId: 'capataz',
  solicitadoEm: AGORA,
  situacao: 'pendente',
  motivo: null,
  decididoPor: null,
  decididoEm: null,
};

describe('D-055 · D-058 · pedidos de aprovação', () => {
  it.each([
    ['transferencia', daFazenda('vaqueiro'), 'ok'],
    ['compra_venda', daFazenda('vaqueiro'), 'acao_fora_do_perfil'],
    ['abate', daFazenda('capataz'), 'ok'],
    ['ajuste_estoque', daFazenda('capataz'), 'acao_fora_do_perfil'],
    ['ajuste_estoque', daFazenda('gerente'), 'ok'],
  ] as const)('pedir %s', (tipo, autor, esperado) => {
    expect(codigo(decidirPedido(null, { tipo: 'pedir', pedido: { ...PEDIDO, tipo } }, por(autor)))).toBe(esperado);
  });

  it.each([
    ['transferencia', 'ok'],
    ['ajuste_estoque', 'ok'],
    ['compra_venda', 'acao_fora_do_perfil'],
    ['abate', 'acao_fora_do_perfil'],
  ] as const)('o gerente decidir %s: %s', (tipo, esperado) => {
    expect(codigo(decidirPedido({ ...PEDIDO, tipo }, { tipo: 'aprovar' }, por(daFazenda('gerente'))))).toBe(esperado);
    expect(podeDecidirPedido(tipo, 'gerente')).toBe(esperado === 'ok');
  });

  it('o dono aprova tudo, ninguém aprova o próprio pedido e o pedido respondido não muda', () => {
    const dono = por(daFazenda('admin'));
    expect(decidirPedido({ ...PEDIDO, tipo: 'abate' }, { tipo: 'aprovar' }, dono)).toMatchObject({
      valor: { situacao: 'aprovado', decididoPor: 'admin', decididoEm: AGORA, motivo: null },
    });
    const doGerente = { ...PEDIDO, solicitanteId: 'gerente' };
    expect(codigo(decidirPedido(doGerente, { tipo: 'aprovar' }, por(daFazenda('gerente'))))).toBe(
      'pedido_da_propria_pessoa',
    );
    expect(codigo(decidirPedido({ ...PEDIDO, situacao: 'aprovado' }, { tipo: 'aprovar' }, dono))).toBe(
      'situacao_nao_permite',
    );
    expect(codigo(decidirPedido(null, { tipo: 'aprovar' }, dono))).toBe('registro_nao_encontrado');
  });

  it.each([
    ['transferencia', daFazenda('gerente'), 'ok'],
    ['transferencia', daFazendaComExcecoes('gerente', { aprovar: 'desliga' }), 'acao_desligada_para_o_usuario'],
    ['transferencia', daFazenda('vaqueiro'), 'acao_fora_do_perfil'],
    ['transferencia', daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }), 'ok'],
    ['compra_venda', daFazenda('gerente'), 'acao_fora_do_perfil'],
    ['compra_venda', daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }), 'ok'],
    ['abate', daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }), 'ok'],
    ['ajuste_estoque', daFazendaComExcecoes('gerente', { aprovar: 'desliga' }), 'acao_desligada_para_o_usuario'],
    ['ajuste_estoque', daFazendaComExcecoes('capataz', { aprovar: 'liga' }), 'ok'],
    ['entrega', daMaxima('gestor_regiao'), 'ok'],
    ['entrega', daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }), 'acao_fora_do_perfil'],
  ] as const)('D-716 · decidir %s com o perfil %s: %s', (tipo, autor, esperado) => {
    expect(codigo(decidirPedido({ ...PEDIDO, tipo }, { tipo: 'aprovar' }, por(autor)))).toBe(esperado);
  });

  it('D-716 · a exceção também decide o que o papel não decidiria e não fura o próprio pedido', () => {
    expect(
      codigo(
        decidirPedido(
          { ...PEDIDO, tipo: 'abate', solicitanteId: 'outro' },
          { tipo: 'aprovar' },
          por(daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' })),
        ),
      ),
    ).toBe('ok');
    expect(
      codigo(
        decidirPedido(
          { ...PEDIDO, tipo: 'transferencia', solicitanteId: 'vaqueiro' },
          { tipo: 'aprovar' },
          por(daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }, 'vaqueiro')),
        ),
      ),
    ).toBe('pedido_da_propria_pessoa');
  });

  it('D-716 · aprovar ligado na fazenda A não decide pedido da fazenda B', () => {
    const autor = daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' });
    expect(codigo(decidirPedido({ ...PEDIDO, fazendaId: 'fazenda-2' }, { tipo: 'aprovar' }, por(autor)))).toBe(
      'sem_vinculo_com_a_fazenda',
    );
  });

  it('D-716 · a exceção de aprovar não vale para entrega e o dono decide os tipos do seu papel', () => {
    expect(podeDecidirPedido('transferencia', 'gerente', { aprovar: 'desliga' })).toBe(false);
    expect(podeDecidirPedido('compra_venda', 'vaqueiro', { aprovar: 'liga' })).toBe(true);
    expect(podeDecidirPedido('entrega', 'vaqueiro', { aprovar: 'liga' })).toBe(false);
    expect(podeDecidirPedido('transferencia', 'gerente')).toBe(true);
    expect(codigo(decidirPedido({ ...PEDIDO, tipo: 'abate' }, { tipo: 'aprovar' }, por(donoDaFazenda())))).toBe('ok');
    expect(codigo(decidirPedido({ ...PEDIDO, tipo: 'abate' }, { tipo: 'aprovar' }, por(daFazenda('admin'))))).toBe(
      'ok',
    );
  });

  it.each([
    ['transferencia', daFazenda('admin'), 'ok'],
    ['ajuste_estoque', daFazenda('admin'), 'ok'],
    ['transferencia', donoDaFazenda(), 'ok'],
    ['compra_venda', daFazenda('gerente'), 'ok'],
    ['entrega', daMaxima('consultor_responsavel'), 'ok'],
  ] as const)('D-058 · pedir %s pelo autor %s: %s', (tipo, autor, esperado) => {
    expect(codigo(decidirPedido(null, { tipo: 'pedir', pedido: { ...PEDIDO, tipo } }, por(autor)))).toBe(esperado);
  });

  it('rejeitar pede motivo', () => {
    const dono = por(daFazenda('admin'));
    expect(codigo(decidirPedido(PEDIDO, { tipo: 'rejeitar', motivo: ' ' }, dono))).toBe('motivo_obrigatorio');
    expect(decidirPedido(PEDIDO, { tipo: 'rejeitar', motivo: ' não ' }, dono)).toMatchObject({
      valor: { situacao: 'rejeitado', motivo: 'não' },
    });
  });
});

const PESSOA: PessoaDaFazenda = {
  id: 'uf1',
  fazendaId: FAZENDA,
  usuarioId: 'vaqueiro',
  versao: 1,
  perfil: 'vaqueiro',
  retiros: [],
  excecoes: [],
  ativo: true,
};

describe('D-053 · D-716 · equipe da fazenda: perfil e exceções', () => {
  const ajustar = { tipo: 'ajustar', perfil: 'leitura', retiros: [], excecoes: [] } as const;

  it('só o dono muda a equipe e ninguém muda o próprio acesso', () => {
    expect(codigo(decidirEquipe(PESSOA, ajustar, por(daFazenda('gerente'))))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirEquipe({ ...PESSOA, usuarioId: 'admin' }, ajustar, por(daFazenda('admin'))))).toBe(
      'nao_muda_o_proprio_acesso',
    );
    expect(codigo(decidirEquipe(null, ajustar, por(daFazenda('admin'))))).toBe('registro_nao_encontrado');
  });

  it('D-057 · capataz precisa de retiro', () => {
    const semRetiro = { ...ajustar, perfil: 'capataz' } as const;
    expect(codigo(decidirEquipe(PESSOA, semRetiro, por(daFazenda('admin'))))).toBe('capataz_sem_retiro');
    expect(codigo(decidirEquipe(PESSOA, { ...semRetiro, retiros: ['r1'] }, por(daFazenda('admin'))))).toBe('ok');
  });

  it('D-1003 · B4 · o admin (dono) não fica preso a retiro', () => {
    const admin = { ...ajustar, perfil: 'admin' } as const;
    expect(codigo(decidirEquipe(PESSOA, { ...admin, retiros: ['r1'] }, por(daFazenda('admin'))))).toBe(
      'admin_sem_retiro',
    );
    expect(codigo(decidirEquipe(PESSOA, admin, por(daFazenda('admin'))))).toBe('ok');
  });

  it('B4 · a fazenda nunca fica sem admin ativo: rebaixar ou desativar o último é recusado', () => {
    const ultimo = { ...PESSOA, perfil: 'admin', retiros: [], outrosAdminsAtivos: 0 } as const;
    const dono = por(daFazenda('admin'));
    expect(codigo(decidirEquipe(ultimo, ajustar, dono))).toBe('ultimo_admin_da_fazenda');
    expect(codigo(decidirEquipe(ultimo, { tipo: 'desativar' }, dono))).toBe('ultimo_admin_da_fazenda');
    expect(codigo(decidirEquipe({ ...ultimo, outrosAdminsAtivos: 1 }, ajustar, dono))).toBe('ok');
    expect(codigo(decidirEquipe(ultimo, { ...ajustar, perfil: 'admin' }, dono))).toBe('ok');
  });

  it('guarda só a exceção que muda o padrão do perfil', () => {
    const decidida = decidirEquipe(
      PESSOA,
      {
        ...ajustar,
        excecoes: [
          { permissao: 'ver_pbc', estado: 'liga' },
          { permissao: 'ver_valores', estado: 'liga' },
          { permissao: 'aprovar', estado: 'desliga' },
        ],
      },
      por(daFazenda('admin')),
    );
    expect(decidida).toMatchObject({ valor: { excecoes: [{ permissao: 'ver_valores', estado: 'liga' }], versao: 2 } });
    expect(permissoesEfetivas('leitura', [{ permissao: 'ver_valores', estado: 'liga' }])).toEqual([
      'ver_pbc',
      'ver_valores',
    ]);
    expect(permissoesEfetivas('leitura', [{ permissao: 'ver_pbc', estado: 'desliga' }])).toEqual([]);
  });

  it('D-1042 · o sócio não perde ver valores, ver PBC nem aprovar; os lançamentos desligados continuam valendo', () => {
    const desligadas = [
      { permissao: 'ver_valores', estado: 'desliga' },
      { permissao: 'ver_pbc', estado: 'desliga' },
      { permissao: 'aprovar', estado: 'desliga' },
      { permissao: 'lancar_cocho', estado: 'desliga' },
      { permissao: 'lancar_batida', estado: 'liga' },
    ] as const;
    expect(excecoesQueValem(desligadas, 'socio')).toEqual([
      { permissao: 'lancar_cocho', estado: 'desliga' },
      { permissao: 'lancar_batida', estado: 'liga' },
    ]);
    expect(excecoesQueValem(desligadas, 'nao_socio')).toEqual(desligadas);
    expect(permissoesDoDono(excecoesQueValem(desligadas, 'socio'))).toEqual(
      expect.arrayContaining(['ver_valores', 'ver_pbc', 'aprovar']),
    );
    expect(permissoesEfetivas('gerente', excecoesQueValem(desligadas, 'socio'))).not.toContain('lancar_cocho');
  });

  it('o dono perde só o que a própria pessoa desligou, e o liga não tira nada (B4.1, D-716)', () => {
    const semPbc = permissoesDoDono([{ permissao: 'ver_pbc', estado: 'desliga' }]);
    expect(semPbc).not.toContain('ver_pbc');
    expect(semPbc).toContain('ver_valores');
    expect(permissoesDoDono([{ permissao: 'ver_pbc', estado: 'liga' }])).toContain('ver_pbc');
  });

  it('desativar e reativar', () => {
    const dono = por(daFazenda('admin'));
    expect(decidirEquipe(PESSOA, { tipo: 'desativar' }, dono)).toMatchObject({ valor: { ativo: false } });
    expect(decidirEquipe({ ...PESSOA, ativo: false }, { tipo: 'reativar' }, dono)).toMatchObject({
      valor: { ativo: true },
    });
  });
});

const CONTRATO: Contrato = {
  id: 'c1',
  clienteId: 'cliente-1',
  versao: 1,
  inicio: '2026-01-15',
  fim: '2027-01-15',
  renovacao: 'manual',
  fazendas: [{ fazendaId: FAZENDA, frequencia: 'mensal' }],
  mensalidade: 9800,
  situacao: 'vigente',
};

const DADOS_SEM_VALOR = {
  id: CONTRATO.id,
  clienteId: CONTRATO.clienteId,
  inicio: CONTRATO.inicio,
  fim: CONTRATO.fim,
  renovacao: CONTRATO.renovacao,
  fazendas: CONTRATO.fazendas,
};

describe('D-622 · D-625 · contrato do cliente', () => {
  const gestor = por(daMaxima('gestor_regiao'));
  const diretoria = por(daMaxima('diretoria'));

  it.each([
    ['gestor', daMaxima('gestor_regiao'), 'ok'],
    ['diretoria', daMaxima('diretoria'), 'ok'],
    ['consultor', daMaxima('consultor_responsavel'), 'acao_fora_do_perfil'],
    ['dono', daFazenda('admin'), 'acao_fora_do_perfil'],
  ])('criar sem valor por %s', (_nome, autor, esperado) => {
    expect(codigo(decidirContrato(null, { tipo: 'criar', contrato: DADOS_SEM_VALOR }, por(autor)))).toBe(esperado);
  });

  it('D-1038 · só a diretoria define a mensalidade: o gestor que manda valor ao criar, renovar ou reajustar é recusado', () => {
    expect(
      codigo(decidirContrato(null, { tipo: 'criar', contrato: { ...DADOS_SEM_VALOR, mensalidade: 9800 } }, gestor)),
    ).toBe('acao_fora_do_perfil');
    expect(codigo(decidirContrato(CONTRATO, { tipo: 'renovar', fim: '2028-01-15', mensalidade: 10500 }, gestor))).toBe(
      'acao_fora_do_perfil',
    );
    expect(
      codigo(decidirContrato(CONTRATO, { tipo: 'reajustar', mensalidade: 10500, vigenteDesde: '2026-06-01' }, gestor)),
    ).toBe('acao_fora_do_perfil');
  });

  it('D-1038 · o gestor cria sem valor e renova mantendo o valor vigente; a diretoria cria com valor e reajusta', () => {
    expect(decidirContrato(null, { tipo: 'criar', contrato: DADOS_SEM_VALOR }, gestor)).toMatchObject({
      valor: { mensalidade: null },
    });
    expect(decidirContrato(CONTRATO, { tipo: 'renovar', fim: '2028-01-15' }, gestor)).toMatchObject({
      valor: { inicio: '2027-01-15', fim: '2028-01-15', mensalidade: 9800 },
    });
    expect(
      decidirContrato(null, { tipo: 'criar', contrato: { ...DADOS_SEM_VALOR, mensalidade: 9800 } }, diretoria),
    ).toMatchObject({ valor: { mensalidade: 9800 } });
    expect(
      decidirContrato(CONTRATO, { tipo: 'reajustar', mensalidade: 10500, vigenteDesde: '2026-06-01' }, diretoria),
    ).toMatchObject({ valor: { mensalidade: 10500, versao: 2 } });
  });

  it('precisa de fazenda, de fim depois do início e de contrato vigente', () => {
    const criar = (parte: Partial<typeof DADOS_SEM_VALOR>) =>
      codigo(decidirContrato(null, { tipo: 'criar', contrato: { ...DADOS_SEM_VALOR, ...parte } }, gestor));
    expect(criar({ fazendas: [] })).toBe('contrato_sem_fazenda');
    expect(criar({ fim: CONTRATO.inicio })).toBe('contrato_com_fim_antes_do_inicio');
    expect(criar({ fazendas: [{ fazendaId: 'outra', frequencia: 'mensal' }] })).toBe('sem_vinculo_com_a_fazenda');
    expect(codigo(decidirContrato(null, { tipo: 'encerrar' }, gestor))).toBe('registro_nao_encontrado');
    expect(codigo(decidirContrato({ ...CONTRATO, situacao: 'encerrado' }, { tipo: 'encerrar' }, gestor))).toBe(
      'situacao_nao_permite',
    );
  });

  it('renovar começa no fim anterior; editar mantém o cliente e o valor (D-623: o valor só muda por reajuste); encerrar fecha', () => {
    expect(
      decidirContrato(CONTRATO, { tipo: 'renovar', fim: '2028-01-15', mensalidade: 10500 }, diretoria),
    ).toMatchObject({
      valor: { inicio: '2027-01-15', fim: '2028-01-15', mensalidade: 10500, versao: 2 },
    });
    expect(
      decidirContrato(
        CONTRATO,
        { tipo: 'editar', contrato: { ...CONTRATO, clienteId: 'outro', mensalidade: 1 } },
        gestor,
      ),
    ).toMatchObject({ valor: { clienteId: 'cliente-1', mensalidade: CONTRATO.mensalidade } });
    expect(decidirContrato(CONTRATO, { tipo: 'encerrar' }, gestor)).toMatchObject({ valor: { situacao: 'encerrado' } });
  });

  it('D-624 · D-1035 · avisa a renovação no prazo do padrão de alertas, e sem prazo não avisa', () => {
    expect(diasAteRenovar('2027-01-15', '2026-12-03')).toBe(43);
    expect(estaPertoDeRenovar('2027-01-15', '2026-12-03', 90)).toBe(true);
    expect(estaPertoDeRenovar('2027-12-15', '2026-12-03', 90)).toBe(false);
    expect(estaPertoDeRenovar('2027-01-15', '2026-12-03', 30)).toBe(false);
    expect(estaPertoDeRenovar('2027-01-15', '2026-12-03', null)).toBe(false);
  });
});
