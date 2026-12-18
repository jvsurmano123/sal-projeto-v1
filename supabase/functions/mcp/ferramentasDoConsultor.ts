import {
  comporConsultor,
  comporDespesas,
  comporDietaPlanejada,
  comporDocumentosDoNucleo,
  comporEntregas,
  comporFechamento,
  comporFormulas,
  comporGiroDeConfinamento,
  comporPadroesMaxima,
  comporPlanoTatico,
  comporRevisaoDaImportacao,
  comporSugestoes,
} from '../_compartilhado/composicao.ts';
import { definirAbrirFazenda } from '../abrir-fazenda/abrirFazenda.ts';
import { definirAjustarPadraoFazenda } from '../ajustar-padrao-fazenda/ajustarPadraoFazenda.ts';
import { definirCadastrarCliente } from '../cadastrar-cliente/cadastrarCliente.ts';
import { definirConcluirRevisaoImportacao } from '../concluir-revisao-importacao/concluirRevisaoImportacao.ts';
import { definirEntregarDocumento } from '../entregar-documento/entregarDocumento.ts';
import { definirEnviarDespesas } from '../enviar-despesas/enviarDespesas.ts';
import { definirEnviarSugestao } from '../enviar-sugestao/enviarSugestao.ts';
import { definirGravarSaldoInicial } from '../gravar-saldo-inicial/gravarSaldoInicial.ts';
import { definirGuardarDietaPlanejada } from '../guardar-dieta-planejada/guardarDietaPlanejada.ts';
import { definirGuardarGiroDeConfinamento } from '../guardar-giro-de-confinamento/guardarGiroDeConfinamento.ts';
import { definirGuardarPlanoTatico } from '../guardar-plano-tatico/guardarPlanoTatico.ts';
import { definirImplantarFazenda } from '../implantar-fazenda/implantarFazenda.ts';
import { definirPublicarDocumento } from '../publicar-documento/publicarDocumento.ts';
import { definirPublicarFechamento } from '../publicar-fechamento/publicarFechamento.ts';
import { definirRegistrarDespesa } from '../registrar-despesa/registrarDespesa.ts';
import { definirSalvarFormula } from '../salvar-formula/salvarFormula.ts';
import { definirSalvarRascunho } from '../salvar-rascunho/salvarRascunho.ts';
import { visivelPara } from './ferramentas.ts';
import { semPreviaEmPdf } from './semPreviaEmPdf.ts';
import { comFuncao, type FerramentaDaFuncao } from './ferramentaDaFuncao.ts';

export const FERRAMENTAS_DO_CONSULTOR: ReadonlyArray<FerramentaDaFuncao> = [
  {
    nome: 'salvar_formula',
    titulo: 'Salvar fórmula',
    descricao: 'Grava uma versão da fórmula de suplemento da fazenda.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirSalvarFormula(comporFormulas())),
  },
  {
    nome: 'salvar_rascunho',
    titulo: 'Salvar rascunho de documento',
    descricao:
      'Salva o rascunho de um documento técnico (lotação, planejamento forrageiro, PAN, calendário sanitário, tratos).',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirSalvarRascunho(comporDocumentosDoNucleo())),
  },
  {
    nome: 'publicar_documento',
    titulo: 'Publicar documento',
    descricao: 'Publica um documento técnico já em rascunho, com a versão esperada.',
    visivel: visivelPara.naMaxima('rotina'),
    destrutiva: true,
    ligar: comFuncao(() => definirPublicarDocumento(comporDocumentosDoNucleo())),
  },
  {
    nome: 'entregar_documento',
    titulo: 'Entregar documento ao cliente',
    descricao: 'Entrega ao cliente um documento publicado ou o relatório da visita. A prévia em PDF fica só no app.',
    visivel: visivelPara.naMaxima('rotina'),
    destrutiva: true,
    ligar: comFuncao(() => semPreviaEmPdf(definirEntregarDocumento(comporEntregas()))),
  },
  {
    nome: 'enviar_sugestao',
    titulo: 'Enviar sugestão de correção',
    descricao: 'Envia à fazenda uma sugestão de correção de um lançamento.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirEnviarSugestao(comporSugestoes())),
  },
  {
    nome: 'publicar_fechamento',
    titulo: 'Publicar fechamento',
    descricao: 'Publica o fechamento de consumo do mês da fazenda.',
    visivel: visivelPara.naMaxima('rotina'),
    destrutiva: true,
    ligar: comFuncao(() => definirPublicarFechamento(comporFechamento())),
  },
  {
    nome: 'gravar_saldo_inicial',
    titulo: 'Gravar saldo inicial',
    descricao: 'Grava o saldo inicial da implantação (rebanho e estoque).',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirGravarSaldoInicial(comporConsultor())),
  },
  {
    nome: 'implantar_fazenda',
    titulo: 'Implantar fazenda',
    descricao: 'Cria retiros e lotes na implantação de uma fazenda.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirImplantarFazenda(comporConsultor())),
  },
  {
    nome: 'abrir_fazenda',
    titulo: 'Abrir fazenda',
    descricao: 'Abre uma fazenda nova de um cliente da carteira.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirAbrirFazenda(comporConsultor())),
  },
  {
    nome: 'cadastrar_cliente',
    titulo: 'Cadastrar cliente',
    descricao: 'Cadastra um cliente provisório com as fazendas e o responsável.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirCadastrarCliente(comporConsultor())),
  },
  {
    nome: 'concluir_revisao_importacao',
    titulo: 'Concluir revisão da importação',
    descricao: 'Conclui a revisão dos dados importados do app antigo para uma fazenda.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirConcluirRevisaoImportacao(comporRevisaoDaImportacao())),
  },
  {
    nome: 'ajustar_padrao_fazenda',
    titulo: 'Ajustar padrão da fazenda',
    descricao: 'Ajusta, para a fazenda, um parâmetro do padrão de manejo da Máxima.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirAjustarPadraoFazenda(comporPadroesMaxima())),
  },
  {
    nome: 'guardar_dieta_planejada',
    titulo: 'Guardar dieta planejada',
    descricao: 'Guarda a dieta planejada da fazenda.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirGuardarDietaPlanejada(comporDietaPlanejada())),
  },
  {
    nome: 'guardar_giro_de_confinamento',
    titulo: 'Guardar giro de confinamento',
    descricao: 'Guarda o giro planejado do confinamento.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirGuardarGiroDeConfinamento(comporGiroDeConfinamento())),
  },
  {
    nome: 'guardar_plano_tatico',
    titulo: 'Guardar plano tático',
    descricao: 'Guarda o plano tático da fazenda.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirGuardarPlanoTatico(comporPlanoTatico())),
  },
  {
    nome: 'registrar_despesa',
    titulo: 'Registrar despesa',
    descricao: 'Lança, corrige ou anula uma despesa do consultor.',
    visivel: visivelPara.naMaxima('rotina'),
    destrutiva: true,
    ligar: comFuncao(() => definirRegistrarDespesa(comporConsultor())),
  },
  {
    nome: 'enviar_despesas',
    titulo: 'Enviar despesas do mês',
    descricao: 'Envia as despesas do mês para aprovação do gestor.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirEnviarDespesas(comporDespesas())),
  },
];
