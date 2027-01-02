import {
  comporDespesas,
  comporFichasDoCampo,
  comporFotosDoCampo,
  comporFotosDoRelatorio,
  comporGestao,
  comporPbcEmPdf,
  comporPdfDosContratos,
  comporPedidosLgpd,
  comporPessoasSemEmail,
  comporRelatoriosDoHistorico,
} from '../_compartilhado/composicao.ts';
import { definirAtenderPedidoLgpd } from '../atender-pedido-lgpd/atenderPedidoLgpd.ts';
import { definirCriarPessoaSemEmail } from '../criar-pessoa-sem-email/criarPessoaSemEmail.ts';
import { definirExportarPbc } from '../exportar-pbc/exportarPbc.ts';
import { definirExportarRelatorio } from '../exportar-relatorio/exportarRelatorio.ts';
import { definirFichaDaBatida } from '../ficha-da-batida/fichaDaBatida.ts';
import { definirGerarDocumentoDeDespesas } from '../gerar-documento-de-despesas/gerarDocumentoDeDespesas.ts';
import { definirGerarNovaSenhaProvisoria } from '../gerar-nova-senha-provisoria/gerarNovaSenhaProvisoria.ts';
import { definirGuardarAnexo } from '../guardar-anexo/guardarAnexo.ts';
import { definirGuardarFoto } from '../guardar-foto/guardarFoto.ts';
import { definirGuardarFotoDoRelatorio } from '../guardar-foto-do-relatorio/guardarFotoDoRelatorio.ts';
import { definirGuardarPdfDoContrato } from '../guardar-pdf-do-contrato/guardarPdfDoContrato.ts';
import { comFuncao, type FerramentaDaFuncao } from './ferramentaDaFuncao.ts';
import { visivelPara } from './ferramentas.ts';

const ROTINA = visivelPara.naMaxima('rotina');

export const FERRAMENTAS_DE_CONTAS_E_ARQUIVOS: ReadonlyArray<FerramentaDaFuncao> = [
  {
    nome: 'criar_pessoa_sem_email',
    titulo: 'Criar pessoa sem e-mail',
    descricao: 'Cria na equipe da fazenda uma pessoa que entra só com código e senha provisória (sem e-mail).',
    visivel: visivelPara.algum(visivelPara.naFazenda('equipe'), ROTINA),
    ligar: comFuncao(() => definirCriarPessoaSemEmail(comporPessoasSemEmail(), comporGestao().lerUsuarioParaAutorizar)),
  },
  {
    nome: 'gerar_nova_senha_provisoria',
    titulo: 'Gerar nova senha provisória',
    descricao: 'Gera uma nova senha provisória para uma pessoa sem e-mail da equipe da fazenda.',
    visivel: visivelPara.algum(visivelPara.naFazenda('equipe'), ROTINA),
    destrutiva: true,
    ligar: comFuncao(() =>
      definirGerarNovaSenhaProvisoria(comporPessoasSemEmail(), comporGestao().lerUsuarioParaAutorizar),
    ),
  },
  {
    nome: 'atender_pedido_lgpd',
    titulo: 'Atender pedido LGPD',
    descricao: 'Atende um pedido do titular pela LGPD (acesso ou exclusão dos dados). A exclusão não tem volta.',
    visivel: visivelPara.algum(
      visivelPara.naFazenda('equipe'),
      visivelPara.naMaxima('suporte'),
      visivelPara.naMaxima('diretoria'),
    ),
    destrutiva: true,
    ligar: comFuncao(() => definirAtenderPedidoLgpd(comporPedidosLgpd())),
  },
  {
    nome: 'guardar_foto',
    titulo: 'Guardar foto do campo',
    descricao: 'Guarda uma foto (JPEG em base64) ligada a um lançamento ou visita do campo.',
    visivel: visivelPara.algum(visivelPara.naFazenda('campo'), ROTINA),
    ligar: comFuncao(() => definirGuardarFoto(comporFotosDoCampo())),
  },
  {
    nome: 'guardar_foto_do_relatorio',
    titulo: 'Guardar foto do relatório da visita',
    descricao: 'Guarda a versão reduzida (JPEG em base64) de uma foto da visita, para o PDF do relatório.',
    visivel: ROTINA,
    ligar: comFuncao(() => definirGuardarFotoDoRelatorio(comporFotosDoRelatorio())),
  },
  {
    nome: 'guardar_anexo',
    titulo: 'Guardar anexo de despesa',
    descricao: 'Guarda o comprovante (JPEG em base64) de uma despesa.',
    visivel: visivelPara.algum(visivelPara.naFazenda('valores'), ROTINA),
    ligar: comFuncao(() => definirGuardarAnexo(comporDespesas())),
  },
  {
    nome: 'guardar_pdf_do_contrato',
    titulo: 'Guardar PDF do contrato',
    descricao: 'Guarda o PDF assinado (em base64) do contrato de um cliente.',
    visivel: visivelPara.naMaxima('gestao'),
    ligar: comFuncao(() => definirGuardarPdfDoContrato(comporPdfDosContratos())),
  },
  {
    nome: 'exportar_pbc',
    titulo: 'Exportar o PBC em PDF',
    descricao: 'Gera o PDF do PBC da fazenda e devolve o arquivo.',
    visivel: visivelPara.algum(visivelPara.naFazenda('painel'), ROTINA),
    leitura: true,
    ligar: comFuncao(() => definirExportarPbc(comporPbcEmPdf())),
  },
  {
    nome: 'exportar_relatorio',
    titulo: 'Exportar relatório do histórico',
    descricao: 'Gera em PDF um relatório do histórico da fazenda (rebanho, nutrição, pastagem) e devolve o arquivo.',
    visivel: visivelPara.algum(visivelPara.naFazenda('painel'), ROTINA),
    leitura: true,
    ligar: comFuncao(() => definirExportarRelatorio(comporRelatoriosDoHistorico())),
  },
  {
    nome: 'ficha_da_batida',
    titulo: 'Ficha da batida',
    descricao: 'Gera em PDF a ficha da batida do dia para o campo e devolve o arquivo.',
    visivel: visivelPara.algum(visivelPara.naFazenda('campo'), ROTINA),
    leitura: true,
    ligar: comFuncao(() => definirFichaDaBatida(comporFichasDoCampo())),
  },
  {
    nome: 'gerar_documento_de_despesas',
    titulo: 'Gerar documento de despesas',
    descricao: 'Gera o PDF do reembolso do mês ou do extrato do cliente e devolve o link.',
    visivel: visivelPara.algum(visivelPara.naFazenda('valores'), ROTINA),
    ligar: comFuncao(() => definirGerarDocumentoDeDespesas(comporDespesas())),
  },
];
