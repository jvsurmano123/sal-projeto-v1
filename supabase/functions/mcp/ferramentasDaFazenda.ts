import {
  comporConfiguracaoDaFazenda,
  comporDespesas,
  comporDocumentoDoCliente,
  comporEstoqueDaFazenda,
  comporEstrutura,
  comporGerirRetiro,
  comporGestao,
  comporNotasDoPbc,
  comporPastagemExtra,
  comporSugestoes,
} from '../_compartilhado/composicao.ts';
import { definirDecidirSugestao } from '../decidir-sugestao/decidirSugestao.ts';
import { definirDefinirCapatazes } from '../definir-capatazes/definirCapatazes.ts';
import { definirExtratoDeDespesas } from '../extrato-de-despesas/extratoDeDespesas.ts';
import { definirGerirEquipeFazenda } from '../gerir-equipe-fazenda/gerirEquipeFazenda.ts';
import { definirGerirEstoqueDaFazenda } from '../gerir-estoque-da-fazenda/gerirEstoqueDaFazenda.ts';
import { definirGerirEstrutura } from '../gerir-estrutura/gerirEstrutura.ts';
import { definirGerirRetiro } from '../gerir-retiro/gerirRetiro.ts';
import { definirRegistrarChuva } from '../registrar-chuva/registrarChuva.ts';
import { definirRegistrarNotaDoPbc } from '../registrar-nota-do-pbc/registrarNotaDoPbc.ts';
import { definirResponderAprovacao } from '../responder-aprovacao/responderAprovacao.ts';
import { definirResponderSatisfacao } from '../responder-satisfacao/responderSatisfacao.ts';
import { definirSalvarConfiguracaoFazenda } from '../salvar-configuracao-fazenda/salvarConfiguracaoFazenda.ts';
import { definirSalvarDocumentoDoCliente } from '../salvar-documento-do-cliente/salvarDocumentoDoCliente.ts';
import { visivelPara } from './ferramentas.ts';
import { comFuncao, type FerramentaDaFuncao } from './ferramentaDaFuncao.ts';

export const FERRAMENTAS_DA_FAZENDA: ReadonlyArray<FerramentaDaFuncao> = [
  {
    nome: 'responder_aprovacao',
    titulo: 'Responder pedido de aprovação',
    descricao:
      'Aprova ou recusa um pedido de aprovação da fazenda (transferência, compra e venda, abate, ajuste de estoque).',
    visivel: visivelPara.naFazenda('valores'),
    destrutiva: true,
    ligar: comFuncao(() => definirResponderAprovacao(comporGestao())),
  },
  {
    nome: 'decidir_sugestao',
    titulo: 'Decidir sugestão de correção',
    descricao: 'Aceita ou recusa a sugestão de correção de um lançamento, ou registra a ação do consultor sobre ela.',
    visivel: visivelPara.algum(visivelPara.naFazenda('painel'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirDecidirSugestao(comporSugestoes())),
  },
  {
    nome: 'registrar_chuva',
    titulo: 'Registrar chuva',
    descricao: 'Registra a leitura dos pluviômetros da fazenda em um dia.',
    visivel: visivelPara.algum(visivelPara.naFazenda('campo'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirRegistrarChuva(comporPastagemExtra())),
  },
  {
    nome: 'gerir_estoque_da_fazenda',
    titulo: 'Gerir estoque da fazenda',
    descricao: 'Lança entradas, saídas e ajustes no estoque de insumos da fazenda.',
    visivel: visivelPara.algum(visivelPara.naFazenda('campo'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirGerirEstoqueDaFazenda(comporEstoqueDaFazenda())),
  },
  {
    nome: 'registrar_nota_do_pbc',
    titulo: 'Registrar nota do PBC',
    descricao: 'Registra uma nota no PBC (painel de bem-estar e controle) da fazenda.',
    visivel: visivelPara.algum(visivelPara.naFazenda('painel'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirRegistrarNotaDoPbc(comporNotasDoPbc())),
  },
  {
    nome: 'responder_satisfacao',
    titulo: 'Responder satisfação',
    descricao: 'Dá a nota rápida (1 a 5) a uma visita ou entrega, ou dispensa a pergunta.',
    visivel: visivelPara.naFazenda('painel'),
    ligar: comFuncao(() => definirResponderSatisfacao(comporGestao())),
  },
  {
    nome: 'gerir_equipe_fazenda',
    titulo: 'Gerir a equipe da fazenda',
    descricao: 'Muda o perfil, os retiros, as exceções de permissão ou desliga uma pessoa da equipe da fazenda.',
    visivel: visivelPara.algum(visivelPara.naFazenda('equipe'), visivelPara.naMaxima('rotina')),
    destrutiva: true,
    ligar: comFuncao(() => definirGerirEquipeFazenda(comporGestao())),
  },
  {
    nome: 'definir_capatazes',
    titulo: 'Definir capatazes',
    descricao: 'Define os capatazes de cada retiro da fazenda.',
    visivel: visivelPara.algum(visivelPara.naFazenda('equipe'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => {
      const { capatazes, lerUsuarioParaAutorizar } = comporEstrutura();
      return definirDefinirCapatazes(capatazes, lerUsuarioParaAutorizar);
    }),
  },
  {
    nome: 'gerir_estrutura',
    titulo: 'Gerir a estrutura da fazenda',
    descricao: 'Cadastra e altera a estrutura física da fazenda (currais, cochos, bebedouros e afins).',
    visivel: visivelPara.algum(visivelPara.naFazenda('configuracoes'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => {
      const { estrutura, lerUsuarioParaAutorizar } = comporEstrutura();
      return definirGerirEstrutura(estrutura, lerUsuarioParaAutorizar);
    }),
  },
  {
    nome: 'gerir_retiro',
    titulo: 'Gerir retiro',
    descricao: 'Cria, renomeia ou inativa um retiro da fazenda.',
    visivel: visivelPara.algum(visivelPara.naFazenda('configuracoes'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => {
      const { retiros, lerUsuarioParaAutorizar } = comporGerirRetiro();
      return definirGerirRetiro(retiros, lerUsuarioParaAutorizar);
    }),
  },
  {
    nome: 'salvar_configuracao_fazenda',
    titulo: 'Salvar configuração da fazenda',
    descricao: 'Grava as configurações da fazenda (fuso, unidades, preferências de operação).',
    visivel: visivelPara.algum(visivelPara.naFazenda('configuracoes'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirSalvarConfiguracaoFazenda(comporConfiguracaoDaFazenda())),
  },
  {
    nome: 'salvar_documento_do_cliente',
    titulo: 'Salvar documento do cliente',
    descricao: 'Salva o rascunho ou publica um documento da área do cliente, com a revisão esperada.',
    visivel: visivelPara.algum(visivelPara.naFazenda('painel'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirSalvarDocumentoDoCliente(comporDocumentoDoCliente())),
  },
  {
    nome: 'extrato_de_despesas',
    titulo: 'Extrato de despesas',
    descricao: 'Lê o extrato de despesas do cliente no período, com o link assinado do último PDF.',
    visivel: visivelPara.algum(visivelPara.naFazenda('valores'), visivelPara.naMaxima('rotina')),
    leitura: true,
    ligar: comFuncao(() => definirExtratoDeDespesas(comporDespesas())),
  },
];
