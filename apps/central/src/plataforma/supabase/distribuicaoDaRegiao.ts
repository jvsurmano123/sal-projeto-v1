import type { ClienteParaDistribuir, DistribuicaoDeExemplo } from '../../funcionalidades/gestao-regional/portas.ts';
import {
  arredondar,
  atribuicaoFixa,
  cargaDaRegiao,
  fazendasDoCliente,
  somarHoras,
  type LinhasDaCarga,
} from './cargaDaRegiao.ts';
import { clientesVisiveis, nomeDaRegiao, type LinhasDaRegiao } from './regiaoDaGestao.ts';
import { clienteSemConsultor } from './semConsultorDaRegiao.ts';

const MS_POR_DIA = 86_400_000;
const DIAS_DA_JANELA_DE_MEDIA = 90;
const MESES_DA_JANELA_DE_MEDIA = 3;

function trocaAte(linhas: LinhasDaRegiao, clienteId: string) {
  return (
    linhas.atribuicoes
      .filter(
        ({ cliente_id, temporaria, fim }) =>
          cliente_id === clienteId && temporaria && fim !== null && fim > linhas.hoje,
      )
      .map(({ fim }) => fim)
      .toSorted()
      .at(-1) ?? null
  );
}

function clienteParaDistribuir(
  linhas: LinhasDaRegiao,
  carga: LinhasDaCarga,
  cliente: { readonly id: string; readonly nome: string },
): ClienteParaDistribuir {
  const fazendas = fazendasDoCliente(linhas, cliente.id);
  const desde = new Date(Date.parse(linhas.hoje) - DIAS_DA_JANELA_DE_MEDIA * MS_POR_DIA).toISOString().slice(0, 10);
  const responsavel = atribuicaoFixa(linhas, cliente.id, 'responsavel');
  const recentes = carga.visitas.filter(
    ({ fazenda_id, dia }) => fazendas.has(fazenda_id) && dia > desde && dia <= linhas.hoje,
  );
  return {
    id: cliente.id,
    nome: cliente.nome,
    detalhe: `${String(fazendas.size)} ${fazendas.size === 1 ? 'fazenda' : 'fazendas'}`,
    horasPorMes: arredondar(somarHoras(recentes) / MESES_DA_JANELA_DE_MEDIA),
    responsavel: responsavel ?? '',
    secundario: atribuicaoFixa(linhas, cliente.id, 'secundario') ?? '',
    trocaAte: trocaAte(linhas, cliente.id),
    semConsultor: clienteSemConsultor(linhas, responsavel),
  };
}

export function distribuicaoDaRegiao(linhas: LinhasDaRegiao, carga: LinhasDaCarga): DistribuicaoDeExemplo {
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    hoje: linhas.hoje,
    consultores: cargaDaRegiao(linhas, carga),
    clientes: clientesVisiveis(linhas).map((cliente) => clienteParaDistribuir(linhas, carga, cliente)),
  };
}
