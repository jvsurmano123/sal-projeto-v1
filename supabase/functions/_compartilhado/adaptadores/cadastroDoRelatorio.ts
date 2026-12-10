import type { ClienteDoServidor } from './clienteDoServidor.ts';

export type Cadastro = {
  readonly fazenda: string;
  readonly nomes: ReadonlyMap<string, string>;
  readonly cochos: ReadonlyMap<string, string>;
  readonly pastos: ReadonlyMap<string, { nome: string; retiroId: string | null }>;
  readonly retiros: ReadonlyMap<string, string>;
  readonly lotes: ReadonlyMap<string, { nome: string; cabecas: number }>;
  readonly pesoDoSacoKg: number | null;
};

export function consultaDeAutores(autores: ReadonlyArray<string>): ReadonlyArray<string> | null {
  return autores.length === 0 ? null : autores;
}

export function nomesDaConsulta(
  consulta: ReadonlyArray<string> | null,
  resposta: {
    readonly data: ReadonlyArray<{ readonly id: string; readonly nome: string }> | null;
    readonly error: unknown;
  },
): ReadonlyMap<string, string> | null {
  if (consulta === null) return new Map();
  if (resposta.error !== null) return null;
  return new Map((resposta.data ?? []).map((linha) => [linha.id, linha.nome]));
}

async function consultasDoCadastro(
  cliente: ClienteDoServidor,
  fazendaId: string,
  consulta: ReadonlyArray<string> | null,
) {
  const [cochos, pastos, retiros, fazenda, lotes, composicoes, configuracao] = await Promise.all([
    cliente.from('cocho').select('id, pasto_id').eq('fazenda_id', fazendaId),
    cliente.from('pasto').select('id, nome, retiro_id').eq('fazenda_id', fazendaId),
    cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId),
    cliente.from('fazenda').select('nome').eq('id', fazendaId).maybeSingle(),
    cliente.from('lote').select('id, nome').eq('fazenda_id', fazendaId),
    cliente.from('lote_composicao').select('lote_id, cabecas').eq('fazenda_id', fazendaId),
    cliente.from('configuracao_da_fazenda').select('peso_do_saco_kg').eq('fazenda_id', fazendaId).maybeSingle(),
  ]);
  const resposta =
    consulta === null ? { data: [], error: null } : await cliente.from('usuario').select('id, nome').in('id', consulta);
  return {
    cochos,
    pastos,
    retiros,
    fazenda,
    lotes,
    composicoes,
    configuracao,
    nomes: nomesDaConsulta(consulta, resposta),
  };
}

type RespostasDoCadastro = Awaited<ReturnType<typeof consultasDoCadastro>>;

function respostasComErro(respostas: RespostasDoCadastro): boolean {
  return [
    respostas.cochos,
    respostas.pastos,
    respostas.retiros,
    respostas.fazenda,
    respostas.lotes,
    respostas.composicoes,
    respostas.configuracao,
  ].some((resposta) => resposta.error !== null);
}

function lista<T>(linhas: readonly T[] | null): readonly T[] {
  return linhas ?? [];
}

function cabecasPorLote(respostas: RespostasDoCadastro): ReadonlyMap<string, number> {
  const cabecas = new Map<string, number>();
  lista(respostas.composicoes.data).forEach((linha) => {
    cabecas.set(linha.lote_id, (cabecas.get(linha.lote_id) ?? 0) + linha.cabecas);
  });
  return cabecas;
}

function montarCadastro(respostas: RespostasDoCadastro): Cadastro | null {
  if (respostas.fazenda.data === null || respostas.nomes === null) return null;
  const cabecas = cabecasPorLote(respostas);
  return {
    fazenda: respostas.fazenda.data.nome,
    nomes: respostas.nomes,
    cochos: new Map(lista(respostas.cochos.data).map((linha) => [linha.id, linha.pasto_id])),
    pastos: new Map(
      lista(respostas.pastos.data).map((linha) => [linha.id, { nome: linha.nome, retiroId: linha.retiro_id }]),
    ),
    retiros: new Map(lista(respostas.retiros.data).map((linha) => [linha.id, linha.nome])),
    lotes: new Map(
      lista(respostas.lotes.data).map((linha) => [linha.id, { nome: linha.nome, cabecas: cabecas.get(linha.id) ?? 0 }]),
    ),
    pesoDoSacoKg: respostas.configuracao.data?.peso_do_saco_kg ?? null,
  };
}

export async function lerCadastro(cliente: ClienteDoServidor, fazendaId: string, autores: ReadonlyArray<string>) {
  const respostas = await consultasDoCadastro(cliente, fazendaId, consultaDeAutores(autores));
  if (respostasComErro(respostas)) return null;
  return montarCadastro(respostas);
}
