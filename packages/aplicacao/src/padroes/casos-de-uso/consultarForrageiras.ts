import {
  capacidadeDeSuporteDoPasto,
  criarFracao,
  criarParametrosDaForrageira,
  falha,
  parametrosEfetivosDoPasto,
  sucesso,
  type DiaDaFazenda,
  type ParametrosDeManejo,
  type Resultado,
  type SuporteNasEpocas,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { lerPadraoDeManejoVigente, type PadraoSemVersaoPublicada } from '../padraoPublicado.ts';
import type { ForrageiraDoPadrao, LeitorDeForrageiras, RepositorioDoPadraoDeManejo } from '../portas.ts';

export type SuporteDaForrageira = SuporteNasEpocas | 'sem_suporte';

export type LinhaDaForrageira = ForrageiraDoPadrao & { readonly suporte: SuporteDaForrageira };

export type ForrageirasVigentes = {
  readonly versao: number;
  readonly vigenteDesde: DiaDaFazenda;
  readonly versaoDoManejo: number;
  readonly manejo: ParametrosDeManejo;
  readonly linhas: ReadonlyArray<LinhaDaForrageira>;
};

export type ForrageirasSemVersaoPublicada = { readonly codigo: 'forrageiras_sem_versao_publicada' };

export type ErroDeConsultarForrageiras = FalhaDeConexao | PadraoSemVersaoPublicada | ForrageirasSemVersaoPublicada;

export type DependenciasDeConsultarForrageiras = {
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly forrageiras: LeitorDeForrageiras;
};

const PRODUCAO_INTEIRA = criarFracao(1);

function suporteDaForrageira(forrageira: ForrageiraDoPadrao, manejo: ParametrosDeManejo): SuporteDaForrageira {
  const parametros = criarParametrosDaForrageira(forrageira.parametros);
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
    const tabela = await dependencias.forrageiras.lerVigente();
    if (!tabela.ok) return tabela;
    if (tabela.valor === null) return falha({ codigo: 'forrageiras_sem_versao_publicada' });
    const vigente = await lerPadraoDeManejoVigente(dependencias.padroes);
    if (!vigente.ok) return vigente;
    const manejo = vigente.valor.padrao.parametros;
    return sucesso({
      versao: tabela.valor.versao,
      vigenteDesde: tabela.valor.vigenteDesde,
      versaoDoManejo: vigente.valor.versao.numero,
      manejo,
      linhas: tabela.valor.forrageiras.map((forrageira) => ({
        ...forrageira,
        suporte: suporteDaForrageira(forrageira, manejo),
      })),
    });
  };
}
