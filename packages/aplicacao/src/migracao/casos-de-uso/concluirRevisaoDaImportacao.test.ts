import type { UsuarioParaAutorizar } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { criarAjustarParametrosDoPasto } from '../../pastagem/casos-de-uso/ajustarParametrosDoPasto.ts';
import { criarCorrigirCategoriaDoLote } from '../../rebanho/casos-de-uso/corrigirCategoriaDoLote.ts';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { dadosDaImportacaoDeExemplo } from '../../testes/importacaoDaFazendaExemplo.ts';
import { criarRevisaoDaImportacaoEmMemoria } from '../../testes/revisaoDaImportacaoEmMemoria.ts';
import { criarConcluirRevisaoDaImportacao } from './concluirRevisaoDaImportacao.ts';
import { criarConsultarRevisaoDaImportacao } from './consultarRevisaoDaImportacao.ts';

const FAZENDA = 'fazenda-boa-vista';
const AGORA = instanteDeTeste('2026-12-02T09:30:00-04:00');

const CONSULTORA: UsuarioParaAutorizar = {
  id: 'consultora-renata',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

const GERENTE: UsuarioParaAutorizar = {
  id: 'gerente',
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'gerente', retiros: [] }],
  equipeMaxima: [],
};

const LOTES = [
  ['lote-7', 'novilha'],
  ['lote-recria-barreiro', 'garrote'],
  ['lote-vacas-do-acude', 'vaca_com_cria'],
] as const;

const PASTOS = [
  ['pasto-grota-funda', 'marandu'],
  ['pasto-cabeceira', 'mombaca'],
  ['pasto-capim-branco', 'marandu'],
] as const;

function montar() {
  const memoria = criarRevisaoDaImportacaoEmMemoria({
    ...dadosDaImportacaoDeExemplo(FAZENDA),
    nomesDosUsuarios: { [CONSULTORA.id]: 'Renata' },
  });
  const relogio = criarRelogioEmMemoria(AGORA);
  const corrigir = criarCorrigirCategoriaDoLote({ cadastro: memoria.cadastro, relogio });
  const ajustar = criarAjustarParametrosDoPasto({ cadastro: memoria.cadastro, padroes: memoria.padroes, relogio });
  return {
    memoria,
    concluir: (usuario: UsuarioParaAutorizar = CONSULTORA, fazendaId = FAZENDA) =>
      criarConcluirRevisaoDaImportacao({ conclusao: memoria.conclusao, relogio })({ usuario, fazendaId }),
    consultar: () =>
      criarConsultarRevisaoDaImportacao({ revisao: memoria.revisao })({ usuario: CONSULTORA, fazendaId: FAZENDA }),
    revisarTudo: async () => {
      for (const [loteId, categoria] of LOTES) {
        await corrigir({ usuario: CONSULTORA, fazendaId: FAZENDA, loteId, categoria });
      }
      for (const [pastoId, forrageiraId] of PASTOS) {
        await ajustar({
          usuario: CONSULTORA,
          fazendaId: FAZENDA,
          pastoId,
          forrageiraId,
          fracaoDaAreaEfetiva: 0.85,
          justificativa: 'Forrageira escolhida na revisão da importação',
          valores: {},
        });
      }
    },
  };
}

describe('D-830 · T-285 · concluirRevisaoDaImportacao · a fazenda entra no núcleo com tudo revisado', () => {
  it('com tudo revisado, registra quem concluiu e quando, e a consulta mostra concluída', async () => {
    const cenario = montar();
    await cenario.revisarTudo();

    const concluida = await cenario.concluir();
    const lida = await cenario.consultar();

    expect(concluida).toEqual({ ok: true, valor: { revisorId: CONSULTORA.id, concluidaEm: AGORA } });
    expect(lida.ok && lida.valor.situacao !== 'sem_importacao' && lida.valor.situacao).toBe('concluida');
    expect(lida.ok && lida.valor.situacao !== 'sem_importacao' && lida.valor.conclusao).toEqual({
      revisorNome: 'Renata',
      revisadoNoDia: '2026-12-02',
    });
  });

  it('D-830 · com pendências, recusa e diz quantas faltam', async () => {
    const cenario = montar();

    expect(await cenario.concluir()).toEqual({ ok: false, erro: { codigo: 'revisao_com_pendencias', faltam: 6 } });
  });

  it('concluir de novo não muda quem concluiu nem quando', async () => {
    const cenario = montar();
    await cenario.revisarTudo();
    await cenario.concluir();

    const outra = await cenario.concluir({ ...CONSULTORA, id: 'outro-consultor' });

    expect(outra).toEqual({ ok: true, valor: { revisorId: CONSULTORA.id, concluidaEm: AGORA } });
  });

  it('fazenda sem importação responde sem_importacao', async () => {
    const cenario = montar();
    const outra = { ...CONSULTORA, vinculos: [{ papel: 'consultor_responsavel', fazendaId: 'outra' }] } as const;

    expect(await cenario.concluir(outra, 'outra')).toEqual({ ok: false, erro: { codigo: 'sem_importacao' } });
  });

  it('D-714 · só quem revisa a importação conclui: o gerente da fazenda é recusado pelo autorizar', async () => {
    const cenario = montar();
    await cenario.revisarTudo();

    const recusada = await cenario.concluir(GERENTE);
    const lida = await cenario.consultar();

    expect(recusada.ok).toBe(false);
    expect(lida.ok && lida.valor.situacao !== 'sem_importacao' && lida.valor.situacao).toBe('pronta_para_concluir');
  });

  it('sem sinal, devolve a falha de conexão', async () => {
    const cenario = montar();
    cenario.memoria.falharAoAcessar({ codigo: 'sem_conexao' });

    expect(await cenario.concluir()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
