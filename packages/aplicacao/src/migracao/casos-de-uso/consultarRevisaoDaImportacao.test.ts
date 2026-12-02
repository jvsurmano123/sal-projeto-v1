import type { CategoriaAnimal, UsuarioParaAutorizar } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { criarAjustarParametrosDoPasto } from '../../pastagem/casos-de-uso/ajustarParametrosDoPasto.ts';
import { criarCorrigirCategoriaDoLote } from '../../rebanho/casos-de-uso/corrigirCategoriaDoLote.ts';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { dadosDaImportacaoDeExemplo } from '../../testes/importacaoDaFazendaExemplo.ts';
import { criarRevisaoDaImportacaoEmMemoria } from '../../testes/revisaoDaImportacaoEmMemoria.ts';
import { criarConsultarRevisaoDaImportacao, type RevisaoDaImportacao } from './consultarRevisaoDaImportacao.ts';

const FAZENDA = 'fazenda-boa-vista';
const AGORA = instanteDeTeste('2026-12-02T09:30:00-04:00');

const CONSULTORA: UsuarioParaAutorizar = {
  id: 'consultora-renata',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

const VAQUEIRO: UsuarioParaAutorizar = {
  id: 'vaqueiro',
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'vaqueiro', retiros: [] }],
  equipeMaxima: [],
};

function montar() {
  const memoria = criarRevisaoDaImportacaoEmMemoria({
    ...dadosDaImportacaoDeExemplo(FAZENDA),
    nomesDosUsuarios: { [CONSULTORA.id]: 'Renata' },
  });
  const relogio = criarRelogioEmMemoria(AGORA);
  return {
    memoria,
    consultar: () =>
      criarConsultarRevisaoDaImportacao({ revisao: memoria.revisao })({ usuario: CONSULTORA, fazendaId: FAZENDA }),
    corrigirCategoria: (loteId: string, categoria: CategoriaAnimal) =>
      criarCorrigirCategoriaDoLote({ cadastro: memoria.cadastro, relogio })({
        usuario: CONSULTORA,
        fazendaId: FAZENDA,
        loteId,
        categoria,
      }),
    escolherForrageira: (pastoId: string, forrageiraId: string) =>
      criarAjustarParametrosDoPasto({ cadastro: memoria.cadastro, padroes: memoria.padroes, relogio })({
        usuario: CONSULTORA,
        fazendaId: FAZENDA,
        pastoId,
        forrageiraId,
        fracaoDaAreaEfetiva: 0.85,
        justificativa: 'Forrageira escolhida na revisão da importação',
        valores: {},
      }),
  };
}

type RevisaoEmAndamento = Exclude<RevisaoDaImportacao, { readonly situacao: 'sem_importacao' }>;

async function revisaoLida(cenario: ReturnType<typeof montar>): Promise<RevisaoEmAndamento> {
  const lida = await cenario.consultar();
  if (!lida.ok || lida.valor.situacao === 'sem_importacao') throw new Error('a revisão deveria existir');
  return lida.valor;
}

describe('D-830 · spec 0004 · T-285 · consultarRevisaoDaImportacao · o que a importação não casou', () => {
  it('lista os lotes a_revisar com o texto do app atual ao lado e o progresso sobre o total de lotes', async () => {
    const revisao = await revisaoLida(montar());

    expect(revisao.lotes.total).toBe(31);
    expect(revisao.lotes.aRevisar).toBe(3);
    expect(revisao.lotes.revisados).toBe(28);
    expect(revisao.lotes.lista.find((lote) => lote.loteId === 'lote-7')).toEqual({
      loteId: 'lote-7',
      noAppAtual: {
        nome: 'Lote 7',
        cabecas: 210,
        pesoMedioEmKg: undefined,
        sexo: 'femea',
        pastoNome: 'Bebedouro 2',
        suplementoNome: undefined,
      },
      situacao: { tipo: 'a_revisar' },
    });
  });

  it('o item já revisado mostra quem revisou e o dia da fazenda da revisão', async () => {
    const revisao = await revisaoLida(montar());

    expect(revisao.lotes.lista[0]?.situacao).toEqual({
      tipo: 'revisado',
      categoria: 'garrote',
      revisorNome: 'Renata',
      revisadoNoDia: '2026-12-01',
    });
    expect(revisao.pastos.lista[0]?.situacao).toEqual({
      tipo: 'revisado',
      forrageiraId: 'decumbens',
      revisorNome: 'Renata',
      revisadoNoDia: '2026-12-01',
    });
  });

  it('pasto sem forrageira do catálogo fica a revisar, com a sugestão quando o capim do app atual casa com uma', async () => {
    const revisao = await revisaoLida(montar());

    expect(revisao.pastos.total).toBe(28);
    expect(revisao.pastos.aRevisar).toBe(3);
    expect(revisao.pastos.lista.find((pasto) => pasto.pastoId === 'pasto-cabeceira')).toMatchObject({
      forrageiraSugeridaId: 'mombaca',
      situacao: { tipo: 'a_revisar' },
      noAppAtual: { capim: 'mombaça/tanzânia', retiroNome: 'Sede' },
    });
  });

  it('lote em pasto desconhecido vem como aviso e não entra na conta do que falta', async () => {
    const revisao = await revisaoLida(montar());

    expect(revisao.lotesSemPasto.map((lote) => lote.noAppAtual.pastoNome)).toEqual(['Capão Velho']);
    expect(revisao.lotes.lista.some((lote) => lote.loteId === 'lote-12')).toBe(false);
    expect(revisao.faltam).toBe(6);
    expect(revisao.situacao).toBe('em_revisao');
  });

  it('escolher a categoria pelo comando tira o lote do que falta', async () => {
    const cenario = montar();

    const corrigido = await cenario.corrigirCategoria('lote-7', 'novilha');
    const revisao = await revisaoLida(cenario);

    expect(corrigido.ok).toBe(true);
    expect(revisao.lotes.aRevisar).toBe(2);
    expect(revisao.faltam).toBe(5);
    expect(revisao.lotes.lista.find((lote) => lote.loteId === 'lote-7')?.situacao).toEqual({
      tipo: 'revisado',
      categoria: 'novilha',
      revisorNome: 'Renata',
      revisadoNoDia: '2026-12-02',
    });
  });

  it('escolher a forrageira pelo comando tira o pasto do que falta', async () => {
    const cenario = montar();

    const ajustado = await cenario.escolherForrageira('pasto-grota-funda', 'marandu');
    const revisao = await revisaoLida(cenario);

    expect(ajustado.ok).toBe(true);
    expect(revisao.pastos.aRevisar).toBe(2);
    expect(revisao.pastos.lista.find((pasto) => pasto.pastoId === 'pasto-grota-funda')?.situacao).toMatchObject({
      tipo: 'revisado',
      forrageiraId: 'marandu',
    });
  });

  it('D-830 · com tudo revisado a revisão fica pronta para concluir e não falta nada', async () => {
    const cenario = montar();
    await cenario.corrigirCategoria('lote-7', 'novilha');
    await cenario.corrigirCategoria('lote-recria-barreiro', 'garrote');
    await cenario.corrigirCategoria('lote-vacas-do-acude', 'vaca_com_cria');
    await cenario.escolherForrageira('pasto-grota-funda', 'marandu');
    await cenario.escolherForrageira('pasto-cabeceira', 'mombaca');
    await cenario.escolherForrageira('pasto-capim-branco', 'marandu');

    const revisao = await revisaoLida(cenario);

    expect(revisao.faltam).toBe(0);
    expect(revisao.situacao).toBe('pronta_para_concluir');
    expect(revisao.conclusao).toBeUndefined();
  });

  it('fazenda sem importação responde sem_importacao', async () => {
    const cenario = montar();
    const outra = { ...CONSULTORA, vinculos: [{ papel: 'consultor_responsavel', fazendaId: 'outra' }] } as const;

    const lida = await criarConsultarRevisaoDaImportacao({ revisao: cenario.memoria.revisao })({
      usuario: outra,
      fazendaId: 'outra',
    });

    expect(lida).toEqual({ ok: true, valor: { situacao: 'sem_importacao' } });
  });

  it('D-714 · só quem corrige a categoria vê a revisão: o vaqueiro é recusado pelo autorizar', async () => {
    const cenario = montar();

    const lida = await criarConsultarRevisaoDaImportacao({ revisao: cenario.memoria.revisao })({
      usuario: VAQUEIRO,
      fazendaId: FAZENDA,
    });

    expect(lida.ok).toBe(false);
  });

  it('sem sinal, devolve a falha de conexão', async () => {
    const cenario = montar();
    cenario.memoria.falharAoAcessar({ codigo: 'sem_conexao' });

    expect(await cenario.consultar()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
