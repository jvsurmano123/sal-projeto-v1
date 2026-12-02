export { criarLeitorDaCarteiraEmMemoria, type FazendaEmMemoria } from './carteiraEmMemoria.ts';
export {
  verificarContratoDeRepositorioDeDocumentos,
  verificarContratoDeRepositorioDeDocumentosDoAno,
} from './contratos.ts';
export {
  criarCadastroDoNucleoEmMemoria,
  criarLeitorDoPadraoDoPastoEmMemoria,
  type CadastroDoNucleoEmMemoria,
  type DadosDoCadastroEmMemoria,
  type DadosDoPadraoDoPastoEmMemoria,
} from './cadastroDoNucleoEmMemoria.ts';
export {
  criarAutenticadorEmMemoria,
  criarLeitorDePapeisEmMemoria,
  criarRelogioEmMemoria,
  type AutenticadorEmMemoria,
  type ContaEmMemoria,
  type OpcoesDoAutenticadorEmMemoria,
} from './emMemoria.ts';
export {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
  criarRepositorioDeDocumentosDoAnoEmMemoria,
  criarRepositorioDeDocumentosEmMemoria,
  type DocumentoGuardado,
  type DocumentoGuardadoNoAno,
  type PastagemEmMemoria,
  type RepositorioDeDocumentosDoAnoEmMemoria,
  type RepositorioDeDocumentosEmMemoria,
} from './lotacaoEmMemoria.ts';
export {
  CODIGO_DO_AUTENTICADOR_EM_MEMORIA,
  CODIGOS_DE_RESERVA_EM_MEMORIA,
  criarConfiancaEmMemoria,
  criarSegundoFatorEmMemoria,
  type ConfiancaEmMemoria,
  type OpcoesDoSegundoFatorEmMemoria,
  type SegundoFatorEmMemoria,
} from './segundoFatorEmMemoria.ts';
export {
  criarLeitorDeNutricaoEmMemoria,
  criarLeitorDePadroesVigentesEmMemoria,
  criarLeitorDoRebanhoAtualEmMemoria,
  criarRepositorioDoPanEmMemoria,
  type DadosDeNutricaoEmMemoria,
  type DadosDoRebanhoAtualEmMemoria,
  type LeitorDeNutricaoEmMemoria,
  type LeitorDePadroesVigentesEmMemoria,
  type LeitorDoRebanhoAtualEmMemoria,
  type RepositorioDoPanEmMemoria,
} from './emMemoria.ts';
export {
  criarRepositorioDeAjustesDaFazendaEmMemoria,
  criarRepositorioDoPadraoDeManejoEmMemoria,
  type RepositorioDeAjustesDaFazendaEmMemoria,
  type RepositorioDoPadraoDeManejoEmMemoria,
} from './padroesEmMemoria.ts';
export {
  criarLotacaoDaFazendaExemploEmMemoria,
  type DadosDaLotacaoEmMemoria,
  type LotacaoEmMemoria,
} from './lotacaoDaFazendaExemplo.ts';
export {
  criarLeitorDeVinculosEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
  type LeitorDeVinculosEmMemoria,
} from './vinculosEmMemoria.ts';
export {
  FAZENDA_EXEMPLO as FAZENDA_EXEMPLO_DA_LOTACAO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
  idDoPasto,
  loteNoPasto,
} from './fazendaExemplo.ts';
export {
  criarPlanejamentoDaFazendaExemploEmMemoria,
  type PlanejamentoEmMemoria,
} from './planejamentoDaFazendaExemplo.ts';
export { BOIS_DO_EXEMPLO_DA_SPEC, SO_O_PASTO_01 } from './cenarioDoPlanejamentoForrageiro.ts';
