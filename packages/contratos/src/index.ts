export type { Database } from './banco.gerado.ts';
export {
  errosDaEntradaInvalida,
  esquemaDeErroDaFuncao,
  esquemaDeFalhaDaFuncao,
  esquemaDeRespostaDaFuncao,
  type ErroDaFuncao,
  type EsquemaDeEntrada,
  type FalhaDaFuncao,
  type RespostaDaFuncao,
  type SucessoDaFuncao,
} from './respostaDaFuncao.ts';
export {
  ehChaveDeServico,
  HOSTS_LOCAIS_DO_NAVEGADOR,
  lerVariaveisDeAmbiente,
  regraDaChavePublicaDoSupabase,
  regraDaUrlDoSupabase,
  regraDoEnderecoWeb,
  type LeituraDoAmbiente,
  type RegraDaVariavel,
  type RegrasDoAmbiente,
  type VariaveisLidas,
} from './ambiente.ts';
