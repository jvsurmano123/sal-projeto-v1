import { autorizar, type RecusaNaFazenda, type UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { podeIrNoRelatorio, type EscolhaDeFoto, type FotoDaVisita } from './fotosDoRelatorio.ts';
import type { ContextoDoComando, RecusaDoComando } from './registro.ts';
import type { Visita } from './visita.ts';

export type RelatorioDaVisita = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly resumo: string | null;
  readonly fotos: ReadonlyArray<EscolhaDeFoto>;
  readonly atualizadoPor: string;
  readonly atualizadoEm: string;
};

export type ComandoDoRelatorio =
  | { readonly tipo: 'salvar_resumo'; readonly resumo: string; readonly lido: string | null }
  | { readonly tipo: 'escolher_fotos'; readonly escolhas: ReadonlyArray<EscolhaDeFoto> };

export type RecusaDoRelatorio =
  | RecusaDoComando
  | RecusaNaFazenda
  | { readonly codigo: 'resumo_mudou' }
  | { readonly codigo: 'foto_fora_do_relatorio'; readonly fotoId: string };

export type BaseDoRelatorio = {
  readonly atual: RelatorioDaVisita | null;
  readonly visita: Visita | null;
  readonly fotos: ReadonlyArray<FotoDaVisita>;
};

type Decisao = Resultado<RelatorioDaVisita, RecusaDoRelatorio>;
type Conteudo = Pick<RelatorioDaVisita, 'resumo' | 'fotos'>;

export function podeEscreverORelatorio(
  autor: UsuarioParaAutorizar,
  { fazendaId, consultorId }: Pick<Visita, 'fazendaId' | 'consultorId'>,
): Resultado<null, RecusaNaFazenda> {
  const autorizado = autorizar(autor, { tipo: 'escrever_relatorio_da_visita', consultorId }, { id: fazendaId });
  return autorizado.ok ? sucesso(null) : autorizado;
}

function trocarEscolhas(
  guardadas: ReadonlyArray<EscolhaDeFoto>,
  novas: ReadonlyArray<EscolhaDeFoto>,
): ReadonlyArray<EscolhaDeFoto> {
  const escolhas = new Map([...guardadas, ...novas].map((escolha) => [escolha.fotoId, escolha]));
  return [...escolhas.values()];
}

function aplicar(
  atual: Conteudo,
  comando: ComandoDoRelatorio,
  fotos: ReadonlyArray<FotoDaVisita>,
): Resultado<Conteudo, RecusaDoRelatorio> {
  if (comando.tipo === 'salvar_resumo') {
    const mudou = atual.resumo !== comando.lido && atual.resumo !== comando.resumo;
    return mudou ? falha({ codigo: 'resumo_mudou' }) : sucesso({ ...atual, resumo: comando.resumo });
  }
  const permitidas = new Set(fotos.filter(podeIrNoRelatorio).map(({ id }) => id));
  const fora = comando.escolhas.find(({ fotoId }) => !permitidas.has(fotoId));
  if (fora !== undefined) return falha({ codigo: 'foto_fora_do_relatorio', fotoId: fora.fotoId });
  return sucesso({ ...atual, fotos: trocarEscolhas(atual.fotos, comando.escolhas) });
}

export function decidirRelatorio(
  { atual, visita, fotos }: BaseDoRelatorio,
  comando: ComandoDoRelatorio,
  { autor, agora }: ContextoDoComando,
): Decisao {
  if (visita === null) return falha({ codigo: 'registro_nao_encontrado' });
  const permitido = podeEscreverORelatorio(autor, visita);
  if (!permitido.ok) return permitido;
  if (visita.situacao !== 'concluida') return falha({ codigo: 'situacao_nao_permite' });
  const aplicado = aplicar(atual ?? { resumo: null, fotos: [] }, comando, fotos);
  if (!aplicado.ok) return aplicado;
  return sucesso({
    id: visita.id,
    fazendaId: visita.fazendaId,
    versao: (atual?.versao ?? 0) + 1,
    resumo: aplicado.valor.resumo,
    fotos: aplicado.valor.fotos,
    atualizadoPor: autor.id,
    atualizadoEm: agora,
  });
}
