import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { PapelDaMaxima } from '../autorizacao/matrizDePermissoes.ts';
import { HOJE_NO_CAMPO, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { agregadosDoLancamento } from './agregadosDoLancamento.ts';
import { aplicarLancamento } from './aplicarLancamento.ts';
import { efeitosDoLancamento } from './efeitosDoLancamento.ts';
import type { FatoDoCampo } from './lancamento.ts';
import type { AcaoDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';
import { autorizarLancamento } from './permissaoDoLancamento.ts';

const EM = '2026-12-21T13:00:00Z';
const ACAO: AcaoDoCampo = {
  id: 'acao-1',
  retiroId: null,
  titulo: 'Limpar o cocho',
  detalhe: null,
  area: 'nutricao',
  prioridade: 'media',
  prazo: '2026-12-30',
  responsavelId: 'gerente',
  origem: 'visita',
  situacao: 'feita',
  feitaEm: '2026-12-20',
};
const VALIDAR: FatoDoCampo = { tipo: 'acao_validada', payload: { acaoId: ACAO.id, visitaId: null, em: EM } };
const reabrir = (motivo: string): FatoDoCampo => ({
  tipo: 'acao_reaberta',
  payload: { acaoId: ACAO.id, visitaId: 'visita-1', motivo, em: EM },
});
const pacoteCom = (acao: AcaoDoCampo): PacoteDoCampo => ({ ...pacoteDoCampoDeTeste(), acoes: [acao] });

function aplicar(acao: AcaoDoCampo, fato: FatoDoCampo) {
  const antes = pacoteCom(acao);
  const lancamento = lancamentoDeTeste(fato);
  const aplicado = aplicarLancamento(antes, lancamento, HOJE_NO_CAMPO);
  if (!aplicado.ok) return { codigo: aplicado.erro.codigo, efeitos: null, acoes: [] };
  const efeitos = efeitosDoLancamento(antes, aplicado.valor, lancamento);
  return { codigo: 'aceito', efeitos, acoes: aplicado.valor.acoes };
}

describe('SAA-267 · placar 10 · validar e reabrir ação pelo campo', () => {
  it('validar a feita gera só o efeito de validação', () => {
    const { efeitos } = aplicar(ACAO, VALIDAR);
    expect(efeitos).toMatchObject({ acoesFeitas: [], acoesValidadas: [{ id: ACAO.id }], acoesReabertas: [] });
  });

  it('validar de novo é aceito sem efeito', () => {
    const { codigo, efeitos } = aplicar({ ...ACAO, validadaEm: '2026-12-20' }, VALIDAR);
    expect(codigo).toBe('aceito');
    expect(efeitos?.acoesValidadas).toEqual([]);
  });

  it('reabrir guarda o motivo e volta para aberta', () => {
    const { acoes, efeitos } = aplicar(ACAO, reabrir(' Faltou um lado '));
    expect(acoes).toMatchObject([{ situacao: 'aberta', feitaEm: null, motivo: 'Faltou um lado' }]);
    expect(efeitos).toMatchObject({
      acoesFeitas: [],
      acoesValidadas: [],
      acoesReabertas: [{ id: ACAO.id, motivo: 'Faltou um lado' }],
    });
  });

  it.each([
    { caso: 'validar a aberta', acao: { ...ACAO, situacao: 'aberta' }, fato: VALIDAR, codigo: 'acao_nao_feita' },
    { caso: 'reabrir a aberta', acao: { ...ACAO, situacao: 'aberta' }, fato: reabrir('x'), codigo: 'acao_nao_feita' },
    {
      caso: 'reabrir a validada',
      acao: { ...ACAO, validadaEm: '2026-12-20' },
      fato: reabrir('x'),
      codigo: 'acao_ja_validada',
    },
    { caso: 'reabrir sem motivo', acao: ACAO, fato: reabrir('  '), codigo: 'motivo_obrigatorio' },
    { caso: 'validar a que não existe', acao: { ...ACAO, id: 'outra' }, fato: VALIDAR, codigo: 'acao_nao_encontrada' },
  ] as const)('recusa $caso', ({ acao, fato, codigo }) => {
    expect(aplicar(acao, fato).codigo).toBe(codigo);
  });

  it('marcar como feita e criar ação continuam com os seus efeitos', () => {
    const feita = aplicar(
      { ...ACAO, situacao: 'aberta', feitaEm: null },
      { tipo: 'acao_feita', payload: { acaoId: ACAO.id, observacao: null } },
    );
    expect(feita.efeitos?.acoesFeitas).toEqual([{ id: ACAO.id }]);
    const gerada = aplicar(ACAO, {
      tipo: 'acao_gerada',
      payload: {
        acaoId: 'acao-2',
        visitaId: 'visita-1',
        itemId: 'limpo',
        titulo: 'Trocar a boia',
        detalhe: null,
        area: 'gestao',
        prioridade: 'alta',
        prazo: '2026-12-30',
        responsavelId: 'gerente',
        em: EM,
      },
    });
    expect(gerada.efeitos).toMatchObject({ acoesFeitas: [], acoesValidadas: [], acoesReabertas: [] });
  });

  it('só os consultores da fazenda decidem, e a ação entra na conferência de versão', () => {
    const pacote = pacoteCom(ACAO);
    const lancamento = lancamentoDeTeste(VALIDAR);
    const pode = (papel: PapelDaMaxima | 'dono_cliente') => {
      const usuario: UsuarioParaAutorizar = {
        id: 'pessoa',
        equipeMaxima: [],
        vinculos: [{ papel, fazendaId: lancamento.fazendaId }],
      };
      return autorizarLancamento(pacote, lancamento, usuario).ok;
    };
    expect(pode('consultor_responsavel')).toBe(true);
    expect(pode('consultor_secundario')).toBe(true);
    expect(pode('gestor_regiao')).toBe(false);
    expect(pode('dono_cliente')).toBe(false);
    expect(agregadosDoLancamento(pacote, lancamento)).toEqual([`acao:${ACAO.id}`]);
  });
});
