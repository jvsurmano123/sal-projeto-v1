import {
  sucesso,
  type ComandoDaVisita,
  type ComandoDoRelatorio,
  type MedidaRespondida,
  type RelatorioDaVisita,
  type Visita,
} from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import type { GravacaoDaGestao } from '../../gestao/portas.ts';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { CONSULTOR_RESPONSAVEL } from '../../testes/fazendaExemplo.ts';
import { fotoDeTeste, itemDeTeste, ROTEIRO, VISITA, VISITA_ID } from '../testes/relatorioMontadoDeTeste.ts';
import { criarRegistrarNaVisita } from './registrarNaVisita.ts';

const NOVO = { ...ROTEIRO, versaoId: 'versao-2', numero: 2, valeDesde: Date.parse('2026-12-04T10:00:00Z') };
const SEM_MEDIDA_NA_NOVA = {
  ...NOVO,
  conteudo: {
    ...ROTEIRO.conteudo,
    secoes: ROTEIRO.conteudo.secoes.map((secao) => ({
      ...secao,
      itens: secao.itens.map((item) => ({ ...item, medida: null })),
    })),
  },
};

function montar(visita: Partial<Visita> = {}) {
  const naVisita: Array<GravacaoDaGestao<Visita>> = [];
  const noRelatorio: Array<GravacaoDaGestao<RelatorioDaVisita>> = [];
  const atual = { ...VISITA, ...visita };
  const registrar = criarRegistrarNaVisita({
    visitas: {
      ler: () => Promise.resolve(sucesso(atual)),
      jaGravou: () => Promise.resolve(sucesso('nova')),
      guardar: (gravacao) => {
        naVisita.push(gravacao);
        return Promise.resolve(sucesso(null));
      },
    },
    relatorios: {
      lerBase: () => Promise.resolve(sucesso({ visita: atual, fotos: [fotoDeTeste('f1')] })),
      ler: () => Promise.resolve(sucesso(null)),
      jaGravou: () => Promise.resolve(sucesso('nova')),
      guardar: (gravacao) => {
        noRelatorio.push(gravacao);
        return Promise.resolve(sucesso(null));
      },
    },
    lerRoteiros: () => Promise.resolve(sucesso([ROTEIRO, SEM_MEDIDA_NA_NOVA])),
    relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-04T14:00:00Z')),
  });
  const enviar = (comando: ComandoDaVisita | ComandoDoRelatorio) =>
    registrar({ chave: 'chave-1', id: VISITA_ID, autor: CONSULTOR_RESPONSAVEL, comando });
  return { enviar, naVisita, noRelatorio };
}

function resposta(itemId: string, medidas: ReadonlyArray<MedidaRespondida>): ComandoDaVisita {
  return { tipo: 'responder_itens', respostas: [{ itemId, situacao: 'atencao', observacao: '', medidas }] };
}

const EM_ANDAMENTO = { situacao: 'em_andamento' as const, checkoutEm: null };
const MEDIDA = [{ pastoId: null, valor: 25 }];

describe('SAA-267 · a versão do roteiro fica fixada na chegada', () => {
  const agendada = {
    situacao: 'agendada' as const,
    checkinEm: null,
    checkoutEm: null,
    roteiroVersaoId: null,
    roteiro: [],
  };

  it('a chegada fixa a versão vigente, mesmo que o aparelho antigo não mande nenhuma', async () => {
    const { enviar, naVisita } = montar(agendada);

    expect((await enviar({ tipo: 'fazer_checkin', kmInicial: 10 })).ok).toBe(true);
    expect(naVisita[0]?.registro.roteiroVersaoId).toBe('versao-2');
  });

  it('a versão que não existe é trocada pela vigente', async () => {
    const { enviar, naVisita } = montar(agendada);

    await enviar({ tipo: 'fazer_checkin', kmInicial: 10, roteiroVersaoId: 'inventada' });
    expect(naVisita[0]?.registro.roteiroVersaoId).toBe('versao-2');
  });
});

describe('SAA-267 · a medida é conferida na versão fixada', () => {
  it('aceita a medida que a versão da visita pede, mesmo depois de a nova deixar de pedir', async () => {
    const { enviar, naVisita } = montar(EM_ANDAMENTO);

    expect((await enviar(resposta('espaco', MEDIDA))).ok).toBe(true);
    expect(naVisita).toHaveLength(1);
  });

  it.each([
    { nome: 'a pergunta que não pede medida', itemId: 'limpo', valor: 25, codigo: 'item_sem_medida' },
    { nome: 'a pergunta fora do roteiro', itemId: 'desconhecida', valor: 25, codigo: 'item_sem_medida' },
    { nome: 'o número negativo', itemId: 'espaco', valor: -1, codigo: 'medida_invalida' },
  ])('recusa $nome e diz em qual item', async ({ itemId, valor, codigo }) => {
    const { enviar, naVisita } = montar(EM_ANDAMENTO);

    expect(await enviar(resposta(itemId, [{ pastoId: null, valor }]))).toMatchObject({
      ok: false,
      erro: { codigo, campo: itemId },
    });
    expect(naVisita).toHaveLength(0);
  });

  it('a aba antiga que devolve a medida já guardada continua salvando', async () => {
    const roteiro = [itemDeTeste('limpo', { medidas: MEDIDA })];
    const { enviar } = montar({ ...EM_ANDAMENTO, roteiro });

    expect((await enviar({ tipo: 'salvar_roteiro', roteiro })).ok).toBe(true);
  });

  it('o computador antigo, que não conhece os campos novos, não apaga os que estão guardados', async () => {
    const guardado = itemDeTeste('espaco', {
      medidas: MEDIDA,
      quantidadeDeFotos: 2,
      doCelular: {
        itemId: 'espaco',
        fotoRef: null,
        em: '2026-12-04T12:00:00Z',
        recebidoEm: '2026-12-04T12:05:00Z',
        origem: 'computador',
      },
    });
    const { enviar, naVisita } = montar({ ...EM_ANDAMENTO, roteiro: [guardado] });

    const enviado = itemDeTeste('espaco', { observacao: 'Texto novo' });
    expect((await enviar({ tipo: 'salvar_roteiro', roteiro: [enviado] })).ok).toBe(true);
    expect(naVisita[0]?.registro.roteiro).toEqual([{ ...guardado, observacao: 'Texto novo' }]);
  });

  it('o roteiro salvo com medida nova em pergunta que não pede é recusado', async () => {
    const { enviar } = montar(EM_ANDAMENTO);
    const roteiro = [itemDeTeste('limpo', { medidas: MEDIDA })];

    expect(await enviar({ tipo: 'salvar_roteiro', roteiro })).toMatchObject({ erro: { codigo: 'item_sem_medida' } });
  });
});

describe('SAA-267 · resumo, fotos e o relatório da aba antiga', () => {
  it('o resumo e a escolha de fotos gravam no relatório e não tocam a visita', async () => {
    const { enviar, naVisita, noRelatorio } = montar();

    expect(await enviar({ tipo: 'salvar_resumo', resumo: 'Texto novo', lido: null })).toEqual(
      sucesso({ id: VISITA_ID, versao: 1 }),
    );
    expect((await enviar({ tipo: 'escolher_fotos', escolhas: [{ fotoId: 'f1', vai: false }] })).ok).toBe(true);
    expect(noRelatorio).toHaveLength(2);
    expect(naVisita).toHaveLength(0);
  });

  it('salvar_relatorio chega ao banco com o próprio comando, que grava os dois lugares juntos', async () => {
    const { enviar, naVisita, noRelatorio } = montar();
    const comando = { tipo: 'salvar_relatorio' as const, relatorio: 'Texto da aba antiga' };

    expect((await enviar(comando)).ok).toBe(true);
    expect(naVisita).toMatchObject([{ comando, registro: { relatorio: 'Texto da aba antiga' } }]);
    expect(noRelatorio).toHaveLength(0);
  });
});
