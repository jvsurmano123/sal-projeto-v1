import { describe, expect, it } from 'vitest';
import { decidirContrato, diasAteRenovar, estaPertoDeRenovar, type Contrato } from './contrato.ts';
import { FAZENDA, daFazenda, daMaxima, por, codigo } from './gestaoDeTeste.ts';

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
