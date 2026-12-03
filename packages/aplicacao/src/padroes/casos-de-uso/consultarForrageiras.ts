import {
  capacidadeDeSuporteDoPasto,
  criarFracao,
  criarParametrosDaForrageira,
  falha,
  parametrosEfetivosDoPasto,
  sucesso,
  versaoVigente,
  type DiaDaFazenda,
  type DocumentoDasForrageiras,
  type ForrageiraInformada,
  type ParametrosDaForrageiraInformados,
  type ParametrosDeManejo,
  type Resultado,
  type SuporteNasEpocas,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { lerPadraoDeManejoVigente, type PadraoSemVersaoPublicada } from '../padraoPublicado.ts';
import type { RepositorioDasForrageiras, RepositorioDoPadraoDeManejo } from '../portas.ts';

export type SuporteDaForrageira = SuporteNasEpocas | 'sem_suporte';

export type LinhaDaForrageira = ForrageiraInformada & { readonly suporte: SuporteDaForrageira };

export type ForrageirasVigentes = {
  readonly versao: number;
  readonly vigenteDesde: DiaDaFazenda;
  readonly versaoDoManejo: number;
  readonly manejo: ParametrosDeManejo;
  readonly linhas: ReadonlyArray<LinhaDaForrageira>;
  readonly documento: DocumentoDasForrageiras;
};

export type ForrageirasSemVersaoPublicada = { readonly codigo: 'forrageiras_sem_versao_publicada' };

export type ErroDeConsultarForrageiras = FalhaDeConexao | PadraoSemVersaoPublicada | ForrageirasSemVersaoPublicada;

export type DependenciasDeConsultarForrageiras = {
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly forrageiras: RepositorioDasForrageiras;
};

const PRODUCAO_INTEIRA = criarFracao(1);

export function suporteDaForrageira(
  informados: ParametrosDaForrageiraInformados,
  manejo: ParametrosDeManejo,
): SuporteDaForrageira {
  const parametros = criarParametrosDaForrageira(informados);
  if (!parametros.ok || !PRODUCAO_INTEIRA.ok) return 'sem_suporte';
  const doPasto = parametrosEfetivosDoPasto({ forrageira: parametros.valor, manejoDaFazenda: manejo });
  if (!doPasto.ok) return 'sem_suporte';
  const suporte = capacidadeDeSuporteDoPasto({
    parametros: doPasto.valor,
    fracaoDeProducaoEfetiva: PRODUCAO_INTEIRA.valor,
  });
  return suporte.ok ? suporte.valor : 'sem_suporte';
}

export function criarConsultarForrageiras(dependencias: DependenciasDeConsultarForrageiras) {
  return async function consultarForrageiras(): Promise<Resultado<ForrageirasVigentes, ErroDeConsultarForrageiras>> {
    const documento = await dependencias.forrageiras.ler();
    if (!documento.ok) return documento;
    const vigente = documento.valor === null ? undefined : versaoVigente(documento.valor);
    if (documento.valor === null || vigente === undefined) {
      return falha({ codigo: 'forrageiras_sem_versao_publicada' });
    }
    const padrao = await lerPadraoDeManejoVigente(dependencias.padroes);
    if (!padrao.ok) return padrao;
    const manejo = padrao.valor.padrao.parametros;
    return sucesso({
      versao: vigente.numero,
      vigenteDesde: vigente.vigenteDesde,
      versaoDoManejo: padrao.valor.versao.numero,
      manejo,
      linhas: vigente.conteudo.forrageiras.map((forrageira) => ({
        ...forrageira,
        suporte: suporteDaForrageira(forrageira.parametros, manejo),
      })),
      documento: documento.valor,
    });
  };
}
