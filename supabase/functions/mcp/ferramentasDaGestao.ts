import {
  comporAprovacaoDoDocumento,
  comporCapacidadeECustoHora,
  comporChamados,
  comporConvites,
  comporDespesas,
  comporEquipeMaxima,
  comporGestao,
  comporPadroesDeTabela,
  comporPadroesDocumentais,
  comporPadroesMaxima,
  comporRegioes,
} from '../_compartilhado/composicao.ts';
import { definirAbrirChamado } from '../abrir-chamado/abrirChamado.ts';
import { definirAprovarDocumento } from '../aprovar-documento/aprovarDocumento.ts';
import { definirCapacidadeECustoHora } from '../definir-capacidade-e-custo-hora/definirCapacidadeECustoHora.ts';
import { definirDecidirDespesa } from '../decidir-despesa/decidirDespesa.ts';
import { definirDistribuirCarteira } from '../distribuir-carteira/distribuirCarteira.ts';
import { definirEditarForrageiras } from '../editar-forrageiras/editarForrageiras.ts';
import { definirEditarPadrao } from '../editar-padrao/editarPadrao.ts';
import { definirGerirContrato } from '../gerir-contrato/gerirContrato.ts';
import { definirGerirConvite } from '../gerir-convite/gerirConvite.ts';
import { definirGerirEquipeMaxima } from '../gerir-equipe-maxima/gerirEquipeMaxima.ts';
import { definirGerirPadraoDeTabela } from '../gerir-padrao-de-tabela/gerirPadraoDeTabela.ts';
import { definirGerirPadraoDocumental } from '../gerir-padrao-documental/gerirPadraoDocumental.ts';
import { definirGerirRegiao } from '../gerir-regiao/gerirRegiao.ts';
import { definirLerCapturaDoChamado } from '../ler-captura-do-chamado/lerCapturaDoChamado.ts';
import { definirPublicarForrageiras } from '../publicar-forrageiras/publicarForrageiras.ts';
import { definirPublicarPadrao } from '../publicar-padrao/publicarPadrao.ts';
import { definirResponderChamado } from '../responder-chamado/responderChamado.ts';
import { visivelPara } from './ferramentas.ts';
import { comFuncao, type FerramentaDaFuncao } from './ferramentaDaFuncao.ts';

export const FERRAMENTAS_DA_GESTAO: ReadonlyArray<FerramentaDaFuncao> = [
  {
    nome: 'gerir_equipe_maxima',
    titulo: 'Gerir a equipe Máxima',
    descricao: 'Muda o papel, a região ou desativa e reativa uma pessoa da equipe Máxima.',
    visivel: visivelPara.naMaxima('gestao'),
    destrutiva: true,
    ligar: comFuncao(() => definirGerirEquipeMaxima(comporEquipeMaxima())),
  },
  {
    nome: 'gerir_regiao',
    titulo: 'Gerir região',
    descricao: 'Cria ou renomeia uma região da Máxima.',
    visivel: visivelPara.naMaxima('diretoria'),
    ligar: comFuncao(() => definirGerirRegiao(comporRegioes())),
  },
  {
    nome: 'distribuir_carteira',
    titulo: 'Distribuir carteira',
    descricao: 'Atribui clientes a consultores (responsável, secundário, troca temporária).',
    visivel: visivelPara.naMaxima('gestao'),
    destrutiva: true,
    ligar: comFuncao(() => definirDistribuirCarteira(comporGestao())),
  },
  {
    nome: 'gerir_contrato',
    titulo: 'Gerir contrato',
    descricao: 'Cria, reajusta ou encerra o contrato de um cliente.',
    visivel: visivelPara.naMaxima('gestao'),
    destrutiva: true,
    ligar: comFuncao(() => definirGerirContrato(comporGestao())),
  },
  {
    nome: 'definir_capacidade_e_custo_hora',
    titulo: 'Definir capacidade e custo-hora',
    descricao: 'Define a capacidade de atendimento e o custo-hora do consultor.',
    visivel: visivelPara.naMaxima('gestao'),
    ligar: comFuncao(() => definirCapacidadeECustoHora(comporCapacidadeECustoHora())),
  },
  {
    nome: 'aprovar_documento',
    titulo: 'Aprovar documento',
    descricao: 'Aprova ou devolve um documento técnico que pede aprovação.',
    visivel: visivelPara.naMaxima('gestao'),
    destrutiva: true,
    ligar: comFuncao(() => definirAprovarDocumento(comporAprovacaoDoDocumento())),
  },
  {
    nome: 'decidir_despesa',
    titulo: 'Decidir despesa',
    descricao: 'Aprova ou recusa, com motivo, as despesas enviadas por um consultor.',
    visivel: visivelPara.naMaxima('gestao'),
    destrutiva: true,
    ligar: comFuncao(() => definirDecidirDespesa(comporDespesas())),
  },
  {
    nome: 'gerir_convite',
    titulo: 'Gerir convite',
    descricao: 'Convida uma pessoa para a fazenda ou para a equipe Máxima, reenvia ou revoga o convite.',
    visivel: visivelPara.algum(visivelPara.naFazenda('equipe'), visivelPara.naMaxima('gestao')),
    ligar: comFuncao(() => definirGerirConvite(comporConvites())),
  },
  {
    nome: 'editar_padrao',
    titulo: 'Editar padrão de manejo',
    descricao: 'Edita o rascunho do padrão de manejo da Máxima.',
    visivel: visivelPara.naMaxima('padroes'),
    ligar: comFuncao(() => definirEditarPadrao(comporPadroesMaxima())),
  },
  {
    nome: 'publicar_padrao',
    titulo: 'Publicar padrão de manejo',
    descricao: 'Publica o padrão de manejo da Máxima.',
    visivel: visivelPara.naMaxima('padroes'),
    destrutiva: true,
    ligar: comFuncao(() => definirPublicarPadrao(comporPadroesMaxima())),
  },
  {
    nome: 'editar_forrageiras',
    titulo: 'Editar tabela de forrageiras',
    descricao: 'Edita o rascunho da tabela de forrageiras.',
    visivel: visivelPara.naMaxima('padroes'),
    ligar: comFuncao(() => definirEditarForrageiras(comporPadroesMaxima())),
  },
  {
    nome: 'publicar_forrageiras',
    titulo: 'Publicar tabela de forrageiras',
    descricao: 'Publica a tabela de forrageiras.',
    visivel: visivelPara.naMaxima('padroes'),
    destrutiva: true,
    ligar: comFuncao(() => definirPublicarForrageiras(comporPadroesMaxima())),
  },
  {
    nome: 'gerir_padrao_documental',
    titulo: 'Gerir padrão documental',
    descricao: 'Edita e publica os padrões dos documentos técnicos.',
    visivel: visivelPara.naMaxima('padroes'),
    ligar: comFuncao(() => definirGerirPadraoDocumental(comporPadroesDocumentais())),
  },
  {
    nome: 'gerir_padrao_de_tabela',
    titulo: 'Gerir padrão de tabela',
    descricao: 'Edita e publica as tabelas padrão (categorias, raças, causas de morte e afins).',
    visivel: visivelPara.naMaxima('padroes'),
    ligar: comFuncao(() => definirGerirPadraoDeTabela(comporPadroesDeTabela())),
  },
  {
    nome: 'abrir_chamado',
    titulo: 'Abrir chamado',
    descricao: 'Reporta um problema ao suporte da Central.',
    visivel: visivelPara.todos,
    ligar: comFuncao(() => definirAbrirChamado(comporChamados())),
  },
  {
    nome: 'ler_captura_do_chamado',
    titulo: 'Ler captura do chamado',
    descricao: 'Devolve o link temporário da captura de tela de um chamado.',
    visivel: visivelPara.algum(visivelPara.todos),
    leitura: true,
    ligar: comFuncao(() => definirLerCapturaDoChamado(comporChamados())),
  },
  {
    nome: 'responder_chamado',
    titulo: 'Responder chamado',
    descricao: 'Responde um chamado do suporte e avisa quem abriu.',
    visivel: visivelPara.naMaxima('suporte'),
    ligar: comFuncao(() => definirResponderChamado(comporChamados())),
  },
];
