import { falha, montarRelatorio, sucesso, type AcaoDoPlano, type PapelDaMaxima, type Visita } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { criarGestaoEmMemoria } from './gestaoEmMemoria.ts';

const VISITA: Visita = {
  id: 'v1',
  fazendaId: 'f1',
  versao: 3,
  consultorId: 'c1',
  dia: '2026-12-21',
  hora: '08:00',
  objetivo: 'Mensal',
  situacao: 'concluida',
  roteiro: [
    {
      item: '',
      resposta: 'problema',
      observacao: '',
      doCelular: { itemId: 'limpo', fotoRef: null, em: '2026-12-21T12:00:00Z' },
    },
  ],
  kmInicial: 1,
  kmFinal: 2,
  checkinEm: '2026-12-21T12:00:00Z',
  checkoutEm: '2026-12-21T15:00:00Z',
  relatorio: 'Observação.',
  motivo: null,
};
const SEGUINTE: Visita = {
  ...VISITA,
  id: 'v2',
  dia: '2027-01-21',
  situacao: 'agendada',
  checkinEm: null,
  checkoutEm: null,
};
const ACAO: AcaoDoPlano = {
  id: 'a1',
  fazendaId: 'f1',
  versao: 1,
  titulo: 'Arrumar a cerca',
  detalhe: '',
  area: 'gestao',
  prioridade: 'alta',
  origem: 'visita',
  origemId: 'v1',
  retiroId: null,
  prazo: '2026-12-30',
  responsavelId: 'gerente',
  situacao: 'aberta',
  motivo: null,
  feitaPor: null,
  feitaEm: null,
  validadaPor: null,
  validadaEm: null,
  criadaPor: 'c1',
};
const FOTO = { id: 'foto-1', eventoId: 'e1', tipoDoEvento: 'roteiro_item', itemId: 'limpo', caminho: 'f1/1.jpg' };
const CHAVE = { fazendaId: 'f1', visitaId: 'v1' };

function abrir(papel: PapelDaMaxima = 'consultor_responsavel') {
  const { leitor, canal } = criarGestaoEmMemoria({
    autor: { id: 'c1', equipeMaxima: [], vinculos: [{ papel, fazendaId: 'f1' }] },
    agora: '2026-12-22T12:00:00Z',
    visitas: [VISITA, SEGUINTE],
    acoes: [ACAO],
    nomes: [{ usuarioId: 'gerente', nome: 'Gerente de Teste', papel: 'gerente' }],
    relatorios: { fotos: [{ ...FOTO, visitaId: 'v1' }] },
  });
  const entregar = (entregaId: string) => canal.entregarRelatorioDaVisita?.({ ...CHAVE, entregaId });
  const salvar = (resumo: string, lido: string | null) =>
    canal.enviarRelatorioDaVisita?.({ chave: 'k', id: 'v1', comando: { tipo: 'salvar_resumo', resumo, lido } });
  return { leitor, canal, entregar, salvar };
}

describe('SAA-267 · relatório da visita em memória, do rascunho à visita seguinte', () => {
  it('salva, monta, entrega e aparece no preparo da próxima', async () => {
    const { leitor, entregar, salvar } = abrir();
    expect(await leitor.lerVisitasSemRelatorio?.()).toMatchObject(sucesso([{ visitaId: 'v1', prazoEmDias: 7 }]));
    expect(await salvar('Cerca caída.', null)).toEqual(sucesso(null));
    const lido = await leitor.lerRelatorioDaVisita?.('v1');
    if (lido?.ok !== true || lido.valor === null) throw new Error('o relatório não abriu');
    const montado = montarRelatorio({ ...lido.valor.fontes, hoje: '2026-12-22' });
    expect(montado).toMatchObject({ resumo: { texto: 'Cerca caída.' }, combinamos: [{ id: 'a1' }], fotosQueVao: 1 });
    expect(await entregar('e1')).toMatchObject(sucesso({ versao: 1 }));
    expect(await leitor.lerVisitasSemRelatorio?.()).toEqual(sucesso([]));
    expect(await leitor.lerPreparoDaVisita?.({ fazendaId: 'f1' })).toMatchObject(
      sucesso({ ultima: { visitaId: 'v1', resumo: 'Cerca caída.' }, acoes: [{ responsavel: 'Gerente de Teste' }] }),
    );
  });

  it('o preparo da própria visita não a traz como última, e a seguinte a vê como anterior', async () => {
    const { leitor, entregar } = abrir();
    const naoEntregue = await leitor.lerRelatorioDaVisita?.('v2');
    expect(naoEntregue).toMatchObject(sucesso({ fontes: { ultimaEntregue: null, anterior: { visitaId: 'v1' } } }));
    expect(await leitor.lerRelatorioDaVisita?.('v1')).toMatchObject(sucesso({ fontes: { anterior: null } }));
    const preparo = (visitaId: string) => leitor.lerPreparoDaVisita?.({ fazendaId: 'f1', visitaId });
    expect(await preparo('v2')).toMatchObject(sucesso({ ultima: null, temVisitaAnterior: true }));
    expect(await preparo('v1')).toMatchObject(sucesso({ ultima: null, temVisitaAnterior: false }));
    await entregar('e1');
    expect(await preparo('v1')).toMatchObject(sucesso({ ultima: null }));
    expect(await preparo('v2')).toMatchObject(sucesso({ ultima: { visitaId: 'v1' } }));
  });

  it('entregar de novo sem mudança devolve a mesma versão; com texto novo, a versão 2', async () => {
    const { leitor, entregar, salvar } = abrir();
    await entregar('e1');
    expect(await entregar('e2')).toMatchObject(sucesso({ versao: 1, entregaId: 'e1' }));
    await salvar('Texto novo.', null);
    expect(await entregar('e3')).toMatchObject(sucesso({ versao: 2 }));
    const entregas = await leitor.lerEntregasDasVisitas?.('f1');
    expect(entregas).toMatchObject(sucesso([{ versao: 2 }, { versao: 1, relatorio: { resumo: 'Observação.' } }]));
  });

  it('o secundário que fez a visita escreve e vê a prévia, mas não entrega', async () => {
    const { leitor, canal, entregar, salvar } = abrir('consultor_secundario');
    expect(await salvar('Texto', null)).toEqual(sucesso(null));
    expect((await canal.verPreviaDoRelatorio?.(CHAVE))?.ok).toBe(true);
    expect(await entregar('e1')).toEqual(falha({ codigo: 'sem_permissao' }));
    expect(await leitor.lerEntregasDasVisitas?.('f1')).toEqual(sucesso([]));
  });

  it('sem resumo não entrega, e foto de fora do relatório é recusada', async () => {
    const { canal, entregar, salvar } = abrir();
    await salvar(' ', null);
    expect(await entregar('e1')).toEqual(falha({ codigo: 'recusado', motivo: 'resumo_obrigatorio' }));
    const jpeg = new Uint8Array([1]);
    const guardar = (fotoId: string) =>
      canal.guardarFotoDoRelatorio?.({ ...CHAVE, fotoId, largura: 1200, altura: 900, jpeg });
    expect(await guardar('foto-1')).toEqual(sucesso(null));
    expect(await guardar('painel')).toEqual(falha({ codigo: 'recusado', motivo: 'foto_fora_do_relatorio' }));
  });
});
