import { describe, expect, it } from 'vitest';
import type { PerfilDaFazenda, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { PapelDaMaxima } from '../autorizacao/matrizDePermissoes.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import { decidirPedido, type PedidoDeAprovacao } from './aprovacao.ts';
import { decidirCarteira, type CarteiraDoCliente } from './carteira.ts';
import { decidirNotaRapida, decidirSatisfacao, resumirNps, trimestreDoDia } from './satisfacao.ts';

const FAZENDA = 'fazenda-1';
const OUTRA = 'fazenda-2';
const AGORA = '2026-12-03T12:00:00.000Z';

function daFazenda(perfil: PerfilDaFazenda, id: string = perfil): UsuarioParaAutorizar {
  return { id, equipeMaxima: [], vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil, retiros: [] }] };
}

function daMaxima(papel: PapelDaMaxima | 'dono_cliente', fazendas: ReadonlyArray<string> = [FAZENDA]) {
  const autor: UsuarioParaAutorizar = {
    id: papel,
    equipeMaxima: [],
    vinculos: fazendas.map((fazendaId) => ({ papel, fazendaId })),
  };
  return autor;
}

const por = (autor: UsuarioParaAutorizar) => ({ autor, agora: AGORA });
const codigo = (resultado: Resultado<unknown, { readonly codigo: string }>) =>
  resultado.ok ? 'ok' : resultado.erro.codigo;

const RESPOSTA = { id: 'r1', fazendaId: FAZENDA, nota: 9, comentario: '  Atende bem  ' };

describe('D-641 · D-642 · NPS trimestral do dono', () => {
  it('dono, admin e gerente respondem; consultor, gestor e vaqueiro não', () => {
    const comando = { tipo: 'responder', resposta: RESPOSTA } as const;
    expect(decidirSatisfacao(null, comando, por(daMaxima('dono_cliente')))).toMatchObject({
      ok: true,
      valor: { nota: 9, comentario: 'Atende bem', respondenteId: 'dono_cliente', respondidoEm: AGORA, versao: 1 },
    });
    expect(codigo(decidirSatisfacao(null, comando, por(daFazenda('admin'))))).toBe('ok');
    expect(codigo(decidirSatisfacao(null, comando, por(daFazenda('gerente'))))).toBe('ok');
    expect(codigo(decidirSatisfacao(null, comando, por(daFazenda('vaqueiro'))))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirSatisfacao(null, comando, por(daMaxima('consultor_responsavel'))))).toBe(
      'acao_fora_do_perfil',
    );
    expect(codigo(decidirSatisfacao(null, comando, por(daMaxima('gestor_regiao'))))).toBe('acao_fora_do_perfil');
  });

  it('nota fora de 0 a 10 é recusada e a resposta gravada não muda', () => {
    const dono = por(daFazenda('admin'));
    for (const nota of [-1, 11, 7.5]) {
      expect(codigo(decidirSatisfacao(null, { tipo: 'responder', resposta: { ...RESPOSTA, nota } }, dono))).toBe(
        'nota_fora_da_escala',
      );
    }
    const gravada = { ...RESPOSTA, versao: 1, respondenteId: 'admin', respondidoEm: AGORA };
    expect(codigo(decidirSatisfacao(gravada, { tipo: 'responder', resposta: RESPOSTA }, dono))).toBe(
      'situacao_nao_permite',
    );
  });

  it('D-641 · D-964 · nota rápida de 1 a 5 grava, nula dispensa e fora da faixa é recusada', () => {
    const nota = { id: 'n1', fazendaId: FAZENDA, evento: 'entrega' as const, eventoId: 'e1', nota: 4 };
    const dono = { autor: daFazenda('admin') };
    for (const valor of [1, 5, null]) {
      expect(codigo(decidirNotaRapida({ ...nota, nota: valor }, dono))).toBe('ok');
    }
    for (const valor of [0, 6, 3.5]) {
      expect(codigo(decidirNotaRapida({ ...nota, nota: valor }, dono))).toBe('nota_fora_da_escala');
    }
    expect(codigo(decidirNotaRapida(nota, { autor: daMaxima('consultor_responsavel') }))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirNotaRapida(nota, { autor: daFazenda('vaqueiro') }))).toBe('acao_fora_do_perfil');
  });

  it('NPS = % promotores (9–10) − % detratores (0–6); sem resposta não há número', () => {
    expect(resumirNps([])).toBeNull();
    expect(resumirNps([10, 9, 8, 7, 6, 0])).toEqual({
      nps: 0,
      respostas: 6,
      promotores: 33,
      neutros: 33,
      detratores: 33,
    });
    expect(resumirNps([10, 10, 9, 3])?.nps).toBe(50);
  });

  it('o trimestre sai do dia', () => {
    expect(trimestreDoDia('2026-12-03')).toBe('2026-T4');
    expect(trimestreDoDia('2027-01-15')).toBe('2027-T1');
    expect(trimestreDoDia('2027-06-30')).toBe('2027-T2');
  });
});

const CARTEIRA: CarteiraDoCliente = {
  id: 'cliente-1',
  versao: 1,
  fazendaIds: [FAZENDA, OUTRA],
  responsavelId: 'ana',
  secundarioId: 'bruno',
  trocaTemporaria: null,
};

describe('D-340 · D-342 · distribuir a carteira', () => {
  const gestor = por(daMaxima('gestor_regiao', [FAZENDA, OUTRA]));

  it('só gestor da região ou diretoria distribui, e em todas as fazendas do cliente', () => {
    const comando = { tipo: 'trocar_responsavel', consultorId: 'carla', inicio: '2026-12-03' } as const;
    expect(decidirCarteira(CARTEIRA, comando, gestor)).toMatchObject({
      ok: true,
      valor: { responsavelId: 'carla', secundarioId: 'bruno', versao: 2 },
    });
    expect(codigo(decidirCarteira(CARTEIRA, comando, por(daMaxima('diretoria', [FAZENDA, OUTRA]))))).toBe('ok');
    expect(codigo(decidirCarteira(CARTEIRA, comando, por(daMaxima('gestor_regiao'))))).toBe(
      'sem_vinculo_com_a_fazenda',
    );
    expect(codigo(decidirCarteira(CARTEIRA, comando, por(daMaxima('consultor_responsavel', [FAZENDA, OUTRA]))))).toBe(
      'acao_fora_do_perfil',
    );
    expect(codigo(decidirCarteira({ ...CARTEIRA, fazendaIds: [] }, comando, gestor))).toBe('sem_vinculo_com_a_fazenda');
    expect(codigo(decidirCarteira(null, comando, gestor))).toBe('registro_nao_encontrado');
  });

  it('recusa troca sem mudança, responsável igual ao secundário e início no passado', () => {
    const dia = '2026-12-03';
    expect(
      codigo(decidirCarteira(CARTEIRA, { tipo: 'trocar_responsavel', consultorId: 'ana', inicio: dia }, gestor)),
    ).toBe('sem_mudanca');
    expect(
      codigo(decidirCarteira(CARTEIRA, { tipo: 'trocar_responsavel', consultorId: 'bruno', inicio: dia }, gestor)),
    ).toBe('responsavel_igual_ao_secundario');
    expect(
      codigo(decidirCarteira(CARTEIRA, { tipo: 'trocar_secundario', consultorId: 'ana', inicio: dia }, gestor)),
    ).toBe('responsavel_igual_ao_secundario');
    expect(
      codigo(
        decidirCarteira(CARTEIRA, { tipo: 'trocar_secundario', consultorId: 'carla', inicio: '2026-11-30' }, gestor),
      ),
    ).toBe('inicio_no_passado');
    expect(
      decidirCarteira(CARTEIRA, { tipo: 'trocar_secundario', consultorId: null, inicio: dia }, gestor),
    ).toMatchObject({
      valor: { secundarioId: null },
    });
  });

  it('troca temporária tem fim depois do início, precisa de responsável e não se sobrepõe', () => {
    const troca = { tipo: 'troca_temporaria', consultorId: 'carla', inicio: '2026-12-10', fim: '2027-01-10' } as const;
    expect(decidirCarteira(CARTEIRA, troca, gestor)).toMatchObject({
      valor: { responsavelId: 'ana', trocaTemporaria: { consultorId: 'carla', fim: '2027-01-10' }, versao: 2 },
    });
    expect(codigo(decidirCarteira(CARTEIRA, { ...troca, fim: '2026-12-10' }, gestor))).toBe('fim_antes_do_inicio');
    expect(codigo(decidirCarteira({ ...CARTEIRA, responsavelId: null }, troca, gestor))).toBe('situacao_nao_permite');
    const comTroca = {
      ...CARTEIRA,
      trocaTemporaria: { consultorId: 'carla', inicio: '2026-12-01', fim: '2026-12-20' },
    };
    expect(codigo(decidirCarteira(comTroca, troca, gestor))).toBe('situacao_nao_permite');
    expect(codigo(decidirCarteira(CARTEIRA, { ...troca, consultorId: 'ana' }, gestor))).toBe('sem_mudanca');
  });
});

describe('D-171 · D-338 · entrega de consultor marcado passa pelo gestor', () => {
  const PEDIDO: PedidoDeAprovacao = {
    id: 'p1',
    fazendaId: FAZENDA,
    versao: 1,
    tipo: 'entrega',
    titulo: 'PAN v3',
    detalhe: '',
    solicitanteId: 'consultor_responsavel',
    solicitadoEm: AGORA,
    situacao: 'pendente',
    motivo: null,
    decididoPor: null,
    decididoEm: null,
  };

  it('o consultor pede; gestor e diretoria decidem; dono e gerente não', () => {
    const pedir = { tipo: 'pedir', pedido: PEDIDO } as const;
    expect(codigo(decidirPedido(null, pedir, por(daMaxima('consultor_responsavel'))))).toBe('ok');
    expect(codigo(decidirPedido(null, pedir, por(daFazenda('gerente'))))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirPedido(PEDIDO, { tipo: 'aprovar' }, por(daMaxima('gestor_regiao'))))).toBe('ok');
    expect(codigo(decidirPedido(PEDIDO, { tipo: 'aprovar' }, por(daMaxima('diretoria'))))).toBe('ok');
    expect(codigo(decidirPedido(PEDIDO, { tipo: 'aprovar' }, por(daFazenda('admin'))))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirPedido(PEDIDO, { tipo: 'rejeitar', motivo: ' ' }, por(daMaxima('gestor_regiao'))))).toBe(
      'motivo_obrigatorio',
    );
  });
});
