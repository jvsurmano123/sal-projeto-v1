import { autorizar, type RecusaNaFazenda, type UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { AcaoNoRelatorio } from './acoesDoRelatorio.ts';
import { marcaDoTexto } from './marcaDoConteudo.ts';
import { relatorioParaOCliente, type FontesDoRelatorio, type RelatorioMontado } from './relatorioMontado.ts';
import type { Visita } from './visita.ts';

export type RelatorioCongelado = {
  readonly dia: string;
  readonly consultor: string;
  readonly resumo: string;
  readonly combinamos: ReadonlyArray<Omit<AcaoNoRelatorio, 'estado'>>;
  readonly marca: string;
  readonly marcaDaEdicao: string;
};

export type EntregaDaVisita = {
  readonly entregaId: string;
  readonly visitaId: string;
  readonly versao: number;
  readonly entregueEm: string;
  readonly caminho: string;
  readonly relatorio: RelatorioCongelado | null;
};

export type RelatorioLido = {
  readonly fontes: Omit<FontesDoRelatorio, 'hoje'>;
  readonly entregas: ReadonlyArray<EntregaDaVisita>;
};

export type NovidadeDepoisDaEntrega = 'dados_novos' | 'texto_ou_fotos' | null;

export type RecusaDaEntrega =
  RecusaNaFazenda | { readonly codigo: 'visita_sem_checkout' } | { readonly codigo: 'resumo_obrigatorio' };

function marcaDaEdicao(montado: RelatorioMontado): string {
  const fotos = montado.vimos.flatMap((item) => item.fotos.filter(({ vai }) => vai).map(({ id }) => id));
  return marcaDoTexto(JSON.stringify([montado.resumo.texto.trim(), fotos.toSorted()]));
}

export function congelarRelatorio(montado: RelatorioMontado): RelatorioCongelado {
  const { dia, consultor, resumo, combinamos } = relatorioParaOCliente(montado);
  return {
    dia,
    consultor,
    resumo,
    combinamos: combinamos.map(({ id, titulo, responsavel, prazo }) => ({ id, titulo, responsavel, prazo })),
    marca: montado.marca,
    marcaDaEdicao: marcaDaEdicao(montado),
  };
}

export function marcaDaConferencia(montado: RelatorioMontado): string {
  return `${montado.marca}:${marcaDaEdicao(montado)}`;
}

export function novidadeDepoisDaEntrega(
  entrega: Pick<EntregaDaVisita, 'relatorio'>,
  montado: RelatorioMontado,
): NovidadeDepoisDaEntrega {
  if (entrega.relatorio === null) return null;
  if (entrega.relatorio.marca !== montado.marca) return 'dados_novos';
  return entrega.relatorio.marcaDaEdicao === marcaDaEdicao(montado) ? null : 'texto_ou_fotos';
}

export function podeEntregarORelatorio(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
): Resultado<null, RecusaNaFazenda> {
  const autorizado = autorizar(usuario, { tipo: 'entregar_relatorio_da_visita' }, { id: fazendaId });
  return autorizado.ok ? sucesso(null) : autorizado;
}

export function conferirEntregaDoRelatorio(
  usuario: UsuarioParaAutorizar,
  visita: Pick<Visita, 'situacao' | 'checkoutEm'>,
  montado: RelatorioMontado,
): Resultado<null, RecusaDaEntrega> {
  const permitido = podeEntregarORelatorio(usuario, montado.fazendaId);
  if (!permitido.ok) return permitido;
  if (visita.situacao !== 'concluida' || visita.checkoutEm === null) return falha({ codigo: 'visita_sem_checkout' });
  return montado.resumo.situacao === 'vazio' ? falha({ codigo: 'resumo_obrigatorio' }) : sucesso(null);
}
