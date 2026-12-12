import type { LinhasDaRegiao } from './regiaoDaGestao.ts';

export function recortarLinhasDaRegiao(linhas: LinhasDaRegiao, regiaoId: string | null | undefined): LinhasDaRegiao {
  if (regiaoId === null || regiaoId === undefined) return linhas;
  const fazendas = linhas.fazendas.filter(({ regiao_id }) => regiao_id === regiaoId);
  const idsDasFazendas = new Set(fazendas.map(({ id }) => id));
  const idsDosClientes = new Set(fazendas.map(({ cliente_id }) => cliente_id));
  return {
    ...linhas,
    regiaoEscolhida: linhas.regioes.find(({ id }) => id === regiaoId)?.nome ?? 'região sem nome',
    equipe: linhas.equipe.filter(({ regiao_id }) => regiao_id === regiaoId),
    fazendas,
    clientes: linhas.clientes.filter(({ id }) => idsDosClientes.has(id)),
    atribuicoes: linhas.atribuicoes.filter(({ cliente_id }) => idsDosClientes.has(cliente_id)),
    contratos: linhas.contratos.filter(({ cliente_id }) => idsDosClientes.has(cliente_id)),
    visitas: linhas.visitas.filter(({ fazenda_id }) => fazenda_id !== undefined && idsDasFazendas.has(fazenda_id)),
    composicoes: linhas.composicoes.filter(({ fazenda_id }) => idsDasFazendas.has(fazenda_id)),
    saudes: linhas.saudes.filter(({ fazenda_id }) => idsDasFazendas.has(fazenda_id)),
  };
}
