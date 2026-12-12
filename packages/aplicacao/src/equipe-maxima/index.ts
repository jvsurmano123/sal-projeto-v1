export {
  criarGerirEquipeMaxima,
  type DependenciasDaEquipeMaxima,
  type ErroDaGestaoDaEquipeMaxima,
  type PedidoDaGestaoDaEquipeMaxima,
} from './gerirEquipeMaxima.ts';
export { criarGerirRegiao, type DependenciasDasRegioes, type ErroDaRegiao, type RegiaoGerida } from './gerirRegiao.ts';
export type {
  CarteiraLiberada,
  FalhaDaGravacaoDaEquipeMaxima,
  FalhaDaGravacaoDaRegiao,
  GravacaoDaRegiao,
  RepositorioDeRegioes,
  PedidoGravadoDaEquipeMaxima,
  RepositorioDaEquipeMaxima,
  SessoesDoAuth,
} from './portas.ts';
