import { describe, expect, it } from 'vitest';
import { decidirAcao, type AcaoDoPlano, type ComandoDaAcao } from './acao.ts';
import { decidirAlerta, type AlertaDaFazenda } from './alerta.ts';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { FAZENDA, AGORA, daFazenda, daMaxima, SEM_VINCULO, por, codigo } from './gestaoDeTeste.ts';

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
