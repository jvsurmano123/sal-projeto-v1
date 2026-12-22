import type { FalhaDeConexao, LeitorDaGestao, VisitaIlegivel } from '@central/aplicacao';
import { esquemaDaLinhaDaVisita, esquemaDaVisitaIlegivel, versoesDoRoteiro } from '@central/contratos';
import {
  comPerguntasEscritas,
  falha,
  sucesso,
  temRespostaDoCelular,
  type Resultado,
  type VersaoDoRoteiro,
  type Visita,
} from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Leitura<T> = Promise<Resultado<T, FalhaDeConexao>>;

async function lerVersoesDoRoteiro(cliente: ClienteSupabase): Leitura<ReadonlyArray<VersaoDoRoteiro>> {
  const [versoes, documentos] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select('id, publicado_em, vigente_desde')
      .eq('tipo', 'roteiro_visita')
      .eq('estado', 'publicada'),
    cliente.from('padrao_documento').select('padrao_versao_id, conteudo').eq('padrao_tipo', 'roteiro_visita'),
  ]);
  if (versoes.error !== null) return falha(falhaDaConsulta(versoes.status));
  if (documentos.error !== null) return falha(falhaDaConsulta(documentos.status));
  return sucesso(versoesDoRoteiro(versoes.data, documentos.data));
}

async function comAsPerguntas(
  cliente: ClienteSupabase,
  visitas: ReadonlyArray<Visita>,
): Leitura<ReadonlyArray<Visita>> {
  if (!visitas.some(({ roteiro }) => temRespostaDoCelular(roteiro))) return sucesso(visitas);
  const versoes = await lerVersoesDoRoteiro(cliente);
  if (!versoes.ok) return versoes;
  return sucesso(
    visitas.map((visita) => ({
      ...visita,
      roteiro: comPerguntasEscritas(visita.roteiro, versoes.valor, visita.roteiroVersaoId ?? null),
    })),
  );
}

function separarIlegiveis(linhas: ReadonlyArray<unknown>) {
  const visitas: Visita[] = [];
  const ilegiveis: VisitaIlegivel[] = [];
  for (const linha of linhas) {
    const lida = esquemaDaLinhaDaVisita.safeParse(linha);
    if (lida.success) visitas.push(lida.data);
    else ilegiveis.push(esquemaDaVisitaIlegivel.parse(linha));
  }
  return { visitas, ilegiveis };
}

export function leiturasDasVisitas(cliente: ClienteSupabase): Pick<LeitorDaGestao, 'lerVisitas' | 'lerVisita'> {
  return {
    lerVisitas: async ({ inicio, fim }) => {
      const resposta = await cliente
        .from('visita')
        .select()
        .gte('dia', inicio)
        .lte('dia', fim)
        .order('dia')
        .order('hora');
      if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
      const { visitas, ilegiveis } = separarIlegiveis(resposta.data);
      const escritas = await comAsPerguntas(cliente, visitas);
      return sucesso({ visitas: escritas.ok ? escritas.valor : visitas, ilegiveis });
    },
    lerVisita: async (id) => {
      const resposta = await cliente.from('visita').select().eq('id', id);
      if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
      const { visitas, ilegiveis } = separarIlegiveis(resposta.data);
      if (ilegiveis.length > 0) return falha({ codigo: 'visita_ilegivel' });
      const escritas = await comAsPerguntas(cliente, visitas);
      return escritas.ok ? sucesso(escritas.valor[0] ?? null) : escritas;
    },
  };
}
