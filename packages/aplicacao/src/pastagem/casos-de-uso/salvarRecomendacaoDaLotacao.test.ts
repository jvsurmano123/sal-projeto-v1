import { describe, expect, it } from 'vitest';
import { ErroInterno, type UsuarioParaAutorizar } from '@central/dominio';
import { diaDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
  criarRepositorioDeDocumentosEmMemoria,
  type DocumentoGuardado,
} from '../../testes/lotacaoEmMemoria.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
  VAQUEIRO,
} from '../../testes/fazendaExemplo.ts';
import type { ConteudoDaLotacao } from '../lotacaoConsultada.ts';
import { criarPublicarLotacao } from './publicarLotacao.ts';
import {
  criarSalvarRecomendacaoDaLotacao,
  type ComandoDeSalvarRecomendacaoDaLotacao,
} from './salvarRecomendacaoDaLotacao.ts';

const RECOMENDACAO = {
  geral: 'Fazenda em atenção na seca: tirar 20 garrotes do Pasto 01 para o Pasto 02.',
  porPasto: [{ pastoId: 'pasto-01', texto: 'Diminuir 20 cabeças até 30/08.' }],
};

function montarCenario(pastagem = PASTAGEM_DA_FAZENDA_EXEMPLO) {
  const documentos = criarRepositorioDeDocumentosEmMemoria<ConteudoDaLotacao>();
  const relogio = criarRelogioEmMemoria(instanteDeTeste('2026-08-15T14:00:00Z'));
  const leitura = {
    pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: pastagem }),
    padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
    rebanho: criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: LOTES_DA_FAZENDA_EXEMPLO }),
  };
  const salvar = criarSalvarRecomendacaoDaLotacao({ ...leitura, relogio, documentos });
  const salvarRecomendacaoDaLotacao = (
    comando: Omit<ComandoDeSalvarRecomendacaoDaLotacao, 'revisao'> & { readonly revisao?: number },
  ) => salvar({ ...comando, revisao: comando.revisao ?? documentos.revisao(comando.fazenda.id) });
  const publicarLotacao = criarPublicarLotacao({ ...leitura, documentos, relogio });
  return { documentos, salvarRecomendacaoDaLotacao, publicarLotacao };
}

function rascunhoGuardado(guardados: ReadonlyArray<DocumentoGuardado<ConteudoDaLotacao>>) {
  const rascunho = guardados.at(-1)?.documento.rascunho;
  if (rascunho === undefined || rascunho === null) {
    throw new ErroInterno('O teste esperava um rascunho guardado');
  }
  return rascunho;
}

function comando(usuario: UsuarioParaAutorizar = CONSULTOR_RESPONSAVEL) {
  return {
    usuario,
    fazenda: FAZENDA_EXEMPLO,
    data: diaDeTeste('2026-08-15'),
    epoca: 'seca' as const,
    recomendacao: RECOMENDACAO,
  };
}

describe('D-099 · D-722 · D-724 · salvar a recomendação da lotação em rascunho', () => {
  it('guarda o rascunho com a recomendação, a lotação calculada e as versões de padrão usadas', async () => {
    const { documentos, salvarRecomendacaoDaLotacao } = montarCenario();

    const resultado = await salvarRecomendacaoDaLotacao(comando());

    expect(resultado.ok).toBe(true);
    expect(documentos.guardados).toHaveLength(1);
    expect(documentos.guardados[0]?.fazendaId).toBe(FAZENDA_EXEMPLO.id);
    const rascunho = rascunhoGuardado(documentos.guardados);
    expect(rascunho.baseadoNa).toBeNull();
    expect(rascunho.conteudo.recomendacao).toEqual(RECOMENDACAO);
    expect(rascunho.conteudo.lotacao.referencia).toEqual({ dia: '2026-08-15', epoca: 'seca' });
    expect(rascunho.conteudo.lotacao.versoesUsadas.padroes).toEqual([
      { tipo: 'forrageiras', numero: 4 },
      { tipo: 'parametros_manejo', numero: 2 },
      { tipo: 'categorias', numero: 1 },
    ]);
    const { fazenda } = rascunho.conteudo.lotacao;
    expect(fazenda.ok && fazenda.valor.relacao.situacao === 'calculada' && fazenda.valor.relacao.valor).toBeCloseTo(
      1.036884,
      6,
    );
  });

  it('depois de publicada a v1, salvar abre um rascunho baseado na v1 sem mudar a versão publicada', async () => {
    const { documentos, salvarRecomendacaoDaLotacao, publicarLotacao } = montarCenario();
    await salvarRecomendacaoDaLotacao(comando());
    await publicarLotacao({ usuario: CONSULTOR_RESPONSAVEL, fazenda: FAZENDA_EXEMPLO });

    await salvarRecomendacaoDaLotacao({
      ...comando(),
      recomendacao: { ...RECOMENDACAO, geral: 'Revisão de outubro.' },
    });

    const documento = documentos.guardados.at(-1)?.documento;
    expect(documento?.rascunho?.baseadoNa).toBe(1);
    expect(documento?.rascunho?.conteudo.recomendacao.geral).toBe('Revisão de outubro.');
    expect(documento?.versoes[0]?.conteudo.recomendacao.geral).toBe(RECOMENDACAO.geral);
  });

  it('o consultor secundário também escreve a recomendação', async () => {
    const { salvarRecomendacaoDaLotacao } = montarCenario();

    expect((await salvarRecomendacaoDaLotacao(comando(CONSULTOR_SECUNDARIO))).ok).toBe(true);
  });

  it('D-714 · sem vínculo com a fazenda: erro de autorização e nada gravado', async () => {
    const { documentos, salvarRecomendacaoDaLotacao } = montarCenario();

    expect(await salvarRecomendacaoDaLotacao(comando(CONSULTOR_DE_OUTRA_FAZENDA))).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: 'editar_lotacao', fazendaId: FAZENDA_EXEMPLO.id },
    });
    expect(documentos.guardados).toEqual([]);
  });

  it('D-714 · o vaqueiro vê a lotação mas não escreve a recomendação, e nada é gravado', async () => {
    const { documentos, salvarRecomendacaoDaLotacao } = montarCenario();

    expect(await salvarRecomendacaoDaLotacao(comando(VAQUEIRO))).toMatchObject({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'editar_lotacao' },
    });
    expect(documentos.guardados).toEqual([]);
  });

  it('ENG-031 · se a lotação não pode ser calculada, devolve o motivo e nada é gravado', async () => {
    const { documentos, salvarRecomendacaoDaLotacao } = montarCenario({
      ...PASTAGEM_DA_FAZENDA_EXEMPLO,
      parametros: PASTAGEM_DA_FAZENDA_EXEMPLO.parametros.map((parametro) => ({
        ...parametro,
        forrageiraId: 'forrageira-aposentada',
      })),
    });

    expect(await salvarRecomendacaoDaLotacao(comando())).toEqual({
      ok: false,
      erro: { codigo: 'forrageira_fora_do_padrao', pastoId: 'pasto-01', forrageiraId: 'forrageira-aposentada' },
    });
    expect(documentos.guardados).toEqual([]);
  });

  it('D-724 · duas gravações sobre a mesma revisão: a segunda é recusada e a primeira fica', async () => {
    const { documentos, salvarRecomendacaoDaLotacao } = montarCenario();
    const geral = (texto: string) => ({ ...comando(), revisao: 0, recomendacao: { geral: texto, porPasto: [] } });

    const [primeira, segunda] = await Promise.all([
      salvarRecomendacaoDaLotacao(geral('Primeira recomendação.')),
      salvarRecomendacaoDaLotacao(geral('Segunda recomendação.')),
    ]);

    expect(primeira.ok && primeira.valor.revisao).toBe(1);
    expect(segunda).toEqual({ ok: false, erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: 0 } });
    expect(rascunhoGuardado(documentos.guardados).conteudo.recomendacao.geral).toBe('Primeira recomendação.');
  });
});
