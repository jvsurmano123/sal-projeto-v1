import {
  comporCadastroDoNucleo,
  comporCadastroDosPastos,
  comporGeometriaDoPasto,
  comporGestao,
  comporLancamentosDoCampo,
  comporPastagemExtra,
} from '../_compartilhado/composicao.ts';
import { definirAjustarPasto } from '../ajustar-pasto/ajustarPasto.ts';
import { definirComentarAcao } from '../comentar-acao/comentarAcao.ts';
import { definirCorrigirCategoriaLote } from '../corrigir-categoria-lote/corrigirCategoriaLote.ts';
import { definirDecidirLancamento } from '../decidir-lancamento/decidirLancamento.ts';
import { definirGuardarAreaIntegrada } from '../guardar-area-integrada/guardarAreaIntegrada.ts';
import { definirGuardarGeometriaDoPasto } from '../guardar-geometria-pasto/guardarGeometriaDoPasto.ts';
import { definirGuardarPasto } from '../guardar-pasto/guardarPasto.ts';
import { definirGuardarVedacaoPlanejada } from '../guardar-vedacao-planejada/guardarVedacaoPlanejada.ts';
import { definirInativarPastos } from '../inativar-pastos/inativarPastos.ts';
import { definirRegistrarAcao } from '../registrar-acao/registrarAcao.ts';
import { definirRegistrarEventos } from '../registrar-eventos/registrarEventos.ts';
import { definirRegistrarVedacao } from '../registrar-vedacao/registrarVedacao.ts';
import { definirRegistrarVisita } from '../registrar-visita/registrarVisita.ts';
import { definirTratarAlerta } from '../tratar-alerta/tratarAlerta.ts';
import { visivelPara } from './ferramentas.ts';
import { comFuncao, type FerramentaDaFuncao } from './ferramentaDaFuncao.ts';

export const FERRAMENTAS_DO_CAMPO: ReadonlyArray<FerramentaDaFuncao> = [
  {
    nome: 'registrar_eventos',
    titulo: 'Registrar lançamentos do campo',
    descricao:
      'Registra lançamentos do campo (trato, sanitário, pesagem, movimentação e outros), até 50 de uma vez, cada um com a sua chave.',
    visivel: visivelPara.algum(visivelPara.naFazenda('campo'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirRegistrarEventos(comporLancamentosDoCampo())),
  },
  {
    nome: 'decidir_lancamento',
    titulo: 'Decidir lançamento',
    descricao: 'Aprova ou recusa um lançamento do campo que espera aprovação.',
    visivel: visivelPara.algum(visivelPara.naFazenda('valores'), visivelPara.naMaxima('rotina')),
    destrutiva: true,
    ligar: comFuncao(() => definirDecidirLancamento(comporLancamentosDoCampo())),
  },
  {
    nome: 'registrar_visita',
    titulo: 'Registrar visita',
    descricao: 'Agenda, inicia, responde, conclui ou cancela uma visita e guarda o resumo e as fotos do relatório.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirRegistrarVisita(comporGestao())),
  },
  {
    nome: 'registrar_acao',
    titulo: 'Registrar ação',
    descricao: 'Cria ou atualiza uma ação do plano da fazenda (responsável, prazo, situação).',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirRegistrarAcao(comporGestao())),
  },
  {
    nome: 'comentar_acao',
    titulo: 'Comentar ação',
    descricao: 'Comenta uma ação do plano da fazenda.',
    visivel: visivelPara.algum(visivelPara.naFazenda('painel'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirComentarAcao(comporGestao())),
  },
  {
    nome: 'tratar_alerta',
    titulo: 'Tratar alerta',
    descricao: 'Trata um alerta da fazenda: assume, resolve ou dispensa com motivo.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirTratarAlerta(comporGestao())),
  },
  {
    nome: 'registrar_vedacao',
    titulo: 'Registrar vedação',
    descricao: 'Registra a vedação de um pasto (início, fim e motivo).',
    visivel: visivelPara.algum(visivelPara.naFazenda('campo'), visivelPara.naMaxima('rotina')),
    ligar: comFuncao(() => definirRegistrarVedacao(comporCadastroDoNucleo())),
  },
  {
    nome: 'guardar_pasto',
    titulo: 'Cadastrar ou alterar pasto',
    descricao: 'Cadastra um pasto novo ou altera o cadastro de um pasto.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirGuardarPasto(comporCadastroDosPastos())),
  },
  {
    nome: 'ajustar_pasto',
    titulo: 'Ajustar parâmetros do pasto',
    descricao: 'Ajusta os parâmetros de manejo de um pasto.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirAjustarPasto(comporCadastroDoNucleo())),
  },
  {
    nome: 'inativar_pastos',
    titulo: 'Inativar pastos',
    descricao: 'Inativa um ou mais pastos da fazenda.',
    visivel: visivelPara.naMaxima('rotina'),
    destrutiva: true,
    ligar: comFuncao(() => definirInativarPastos(comporCadastroDosPastos())),
  },
  {
    nome: 'guardar_geometria_pasto',
    titulo: 'Guardar o desenho do pasto',
    descricao: 'Guarda o polígono (GeoJSON) de um pasto.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirGuardarGeometriaDoPasto(comporGeometriaDoPasto())),
  },
  {
    nome: 'guardar_vedacao_planejada',
    titulo: 'Guardar vedação planejada',
    descricao: 'Guarda a vedação planejada dos pastos para a época.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirGuardarVedacaoPlanejada(comporPastagemExtra())),
  },
  {
    nome: 'guardar_area_integrada',
    titulo: 'Guardar área integrada',
    descricao: 'Guarda a área de integração lavoura-pecuária da fazenda.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirGuardarAreaIntegrada(comporPastagemExtra())),
  },
  {
    nome: 'corrigir_categoria_lote',
    titulo: 'Corrigir categoria do lote',
    descricao: 'Corrige a categoria animal de um lote.',
    visivel: visivelPara.naMaxima('rotina'),
    ligar: comFuncao(() => definirCorrigirCategoriaLote(comporCadastroDoNucleo())),
  },
];
