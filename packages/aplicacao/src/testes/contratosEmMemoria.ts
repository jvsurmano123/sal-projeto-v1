import {
  contratoMensalidadeNoDia,
  falha,
  sucesso,
  type ComandoDoContrato,
  type Contrato,
  type ContratoValorVersionado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type {
  ContratoArquivoRegistrado,
  HistoricoDoContrato,
  PdfDoContratoParaEnviar,
} from '../gestao/arquivoDoContrato.ts';
import { criarGuardarPdfDoContrato } from '../gestao/casos-de-uso/guardarPdfDoContrato.ts';
import type { EnvioDaGestao } from '../gestao/portas.ts';

type ColecaoDeContratos = {
  readonly todos: () => ReadonlyArray<Contrato>;
  readonly enviar: (pedido: { readonly id: string; readonly comando: ComandoDoContrato }) => EnvioDaGestao;
};

type PedidoDoContrato = { readonly id: string; readonly comando: ComandoDoContrato };
type Valores = Map<string, ReadonlyArray<ContratoValorVersionado>>;

type Estado = {
  readonly contratos: ColecaoDeContratos;
  readonly valores: Valores;
  readonly arquivos: Map<string, ContratoArquivoRegistrado>;
  readonly pdfs: Map<string, Uint8Array>;
  readonly agora: string;
};

const SEM_PERMISSAO = ['sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil'];
const TAMANHO_DO_SHA256 = 64;
const SHA256_EM_MEMORIA = '0'.repeat(TAMANHO_DO_SHA256);
const DIGITOS_DO_DIA = 10;

function valoresIniciais(contrato: Contrato): ContratoValorVersionado[] {
  if (contrato.mensalidade === null) return [];
  return [{ versao: contrato.versao, mensalidade: contrato.mensalidade, vigenteDesde: contrato.inicio }];
}

function vigenciaDoNovoValor(
  comando: ComandoDoContrato,
  contrato: Contrato,
  ultimo: ContratoValorVersionado | undefined,
): string | null {
  if (comando.tipo === 'reajustar') return comando.vigenteDesde;
  if (ultimo !== undefined && ultimo.mensalidade === contrato.mensalidade) return ultimo.vigenteDesde;
  return contrato.inicio;
}

function lerContrato(estado: Estado, id: string): Contrato | undefined {
  return estado.contratos.todos().find((contrato) => contrato.id === id);
}

function enviarComHistorico(estado: Estado) {
  return async (pedido: PedidoDoContrato): EnvioDaGestao => {
    const enviado = await estado.contratos.enviar(pedido);
    const gravado = lerContrato(estado, pedido.id);
    if (!enviado.ok || gravado === undefined || gravado.mensalidade === null) return enviado;
    const historico = estado.valores.get(gravado.id) ?? [];
    const novo = {
      versao: gravado.versao,
      mensalidade: gravado.mensalidade,
      vigenteDesde: vigenciaDoNovoValor(pedido.comando, gravado, historico.at(-1)),
    };
    estado.valores.set(gravado.id, [...historico, novo]);
    return enviado;
  };
}

function lerContratosVigentes(estado: Estado) {
  return () => {
    const hoje = estado.agora.slice(0, DIGITOS_DO_DIA);
    const lidos = estado.contratos.todos().map((contrato) => {
      const dia = hoje < contrato.inicio ? contrato.inicio : hoje;
      const historico = estado.valores.get(contrato.id);
      const mensalidade = historico === undefined ? contrato.mensalidade : contratoMensalidadeNoDia(historico, dia);
      return { ...contrato, mensalidade };
    });
    return Promise.resolve(sucesso(lidos));
  };
}

function lerHistorico(estado: Estado) {
  return (contratoId: string) => {
    const historico: HistoricoDoContrato = {
      valores: estado.valores.get(contratoId) ?? [],
      arquivos: [...estado.arquivos.values()].filter((arquivo) => arquivo.contratoId === contratoId),
    };
    return Promise.resolve(sucesso(historico));
  };
}

function criarGuardarPdfEmMemoria(estado: Estado) {
  return criarGuardarPdfDoContrato({
    contratos: { ler: (id) => Promise.resolve(sucesso(lerContrato(estado, id) ?? null)) },
    arquivos: {
      buscar: (id) => Promise.resolve(sucesso(estado.arquivos.get(id) ?? null)),
      registrar: (novo, pdf) => {
        const caminho = `${novo.clienteId}/${novo.contratoId}/${novo.id}.pdf`;
        const sha256 = SHA256_EM_MEMORIA;
        const registrado = { ...novo, caminho, sha256, bytes: pdf.length, enviadoEm: estado.agora };
        estado.arquivos.set(novo.id, registrado);
        estado.pdfs.set(caminho, pdf);
        return Promise.resolve(sucesso(registrado));
      },
    },
  });
}

function enviarPdf(estado: Estado, autor: UsuarioParaAutorizar) {
  const guardarPdf = criarGuardarPdfEmMemoria(estado);
  return async (pedido: PdfDoContratoParaEnviar): EnvioDaGestao => {
    const guardado = await guardarPdf({ ...pedido, autor });
    if (guardado.ok) return sucesso(null);
    const { codigo } = guardado.erro;
    if (codigo === 'sem_conexao' || codigo === 'falha_no_servidor') return falha({ codigo });
    return falha(SEM_PERMISSAO.includes(codigo) ? { codigo: 'sem_permissao' } : { codigo: 'recusado', motivo: codigo });
  };
}

function baixarPdf(estado: Estado) {
  return (caminho: string) => {
    const pdf = estado.pdfs.get(caminho);
    return Promise.resolve(pdf === undefined ? falha({ codigo: 'falha_no_servidor' as const }) : sucesso(pdf));
  };
}

export function criarContratosEmMemoria(entrada: {
  readonly autor: UsuarioParaAutorizar;
  readonly agora: string;
  readonly contratos: ColecaoDeContratos;
}) {
  const { autor, agora, contratos } = entrada;
  const valores: Valores = new Map(contratos.todos().map((contrato) => [contrato.id, valoresIniciais(contrato)]));
  const estado: Estado = { contratos, valores, arquivos: new Map(), pdfs: new Map(), agora };
  return {
    enviarContrato: enviarComHistorico(estado),
    lerContratos: lerContratosVigentes(estado),
    lerHistoricoDoContrato: lerHistorico(estado),
    enviarPdfDoContrato: enviarPdf(estado, autor),
    baixarPdfDoContrato: baixarPdf(estado),
  };
}
