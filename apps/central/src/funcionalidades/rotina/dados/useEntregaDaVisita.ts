import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import {
  marcaDaConferencia,
  montarRelatorio,
  novidadeDepoisDaEntrega,
  type RelatorioLido,
  type RelatorioMontado,
} from '@central/dominio';
import { useEffect, useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type { PortasDoRelatorio } from './portasDoRelatorio.ts';
import type { EdicaoDoRelatorio } from './useEdicaoDoRelatorio.ts';
import type { VisitaAberta, VisitaComRelatorio } from './useVisitaAberta.ts';

export type PassoDaEntrega =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'abrindo_previa' | 'conferindo' }
  | { readonly tipo: 'previa'; readonly endereco: string }
  | { readonly tipo: 'confirmar' | 'entregando'; readonly montado: RelatorioMontado }
  | { readonly tipo: 'falhou'; readonly texto: string };

type Dependencias = {
  readonly aberta: VisitaComRelatorio;
  readonly portas: PortasDoRelatorio;
  readonly edicao: EdicaoDoRelatorio;
  readonly reler: () => Promise<VisitaAberta>;
};

const TEXTO_NAO_SALVO = 'O resumo ainda não foi salvo. Seu texto continua aqui. Tente de novo.';
const RESUMO_LONGO = 'Encurte o resumo para continuar. Seu texto continua aqui.';
const SEM_SINAL = 'Sem sinal. Seu texto continua aqui. Tente de novo quando conectar.';
const SEM_CONFIRMACAO =
  'O servidor não confirmou a entrega. Tente de novo: se ela já foi feita, não sai uma segunda versão.';
const OUTRA_ENTREGA =
  'Outra entrega desta visita foi feita ao mesmo tempo. Confira a versão que aparece aqui antes de entregar de novo.';
const RELATORIO_MUDOU =
  'O relatório mudou depois que esta tela abriu. Nada foi entregue. Confira o que aparece aqui e entregue de novo.';
const FALHAS_DAS_FOTOS = ['foto_indisponivel', 'fotos_sem_reducao'];
const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  foto_indisponivel: 'Uma das fotos marcadas não abriu. Tente de novo ou desmarque a foto.',
  fotos_sem_reducao:
    'As fotos deixaram o PDF grande demais. Veja o aviso nas fotos, desmarque algumas e tente de novo.',
  relatorio_grande_demais: 'O PDF passou do tamanho permitido. Desmarque algumas fotos.',
  resumo_obrigatorio: 'Escreva o resumo para entregar',
  visita_sem_checkout: 'O check-out desta visita ainda não chegou ao servidor.',
};

function textoDaRecusa(falha: FalhaDoPedidoDeGestao, semResposta: string): string {
  if (falha.codigo === 'sem_permissao') return 'O seu papel não permite esta ação.';
  if (falha.codigo === 'recusado') return TEXTO_DA_RECUSA[falha.motivo] ?? 'O servidor recusou. Atualize a tela.';
  return semResposta;
}

function avisoParaConferirDeNovo(falha: FalhaDoPedidoDeGestao): string | null {
  if (falha.codigo === 'registro_desatualizado') return OUTRA_ENTREGA;
  return falha.codigo === 'recusado' && falha.motivo === 'relatorio_mudou' ? RELATORIO_MUDOU : null;
}

function fotosMarcadas({ vimos }: RelatorioMontado) {
  return vimos.flatMap(({ fotos }) => fotos).filter(({ vai }) => vai);
}

type Pronto = { readonly montado: RelatorioMontado; readonly entregas: RelatorioLido['entregas'] };
type Tentativa = { readonly entregaId: string; readonly marca: string };

function jaEntregue({ montado, entregas: [ultima] }: Pronto): boolean {
  return ultima !== undefined && ultima.relatorio !== null && novidadeDepoisDaEntrega(ultima, montado) === null;
}

function useChaveDaEntrega(novoId: () => string) {
  const tentativa = useRef<Tentativa | null>(null);
  return {
    conferir: ({ montado, entregas }: Pronto) => {
      const { current: atual } = tentativa;
      const chegou = entregas.some(({ entregaId }) => entregaId === atual?.entregaId);
      if (chegou || atual?.marca !== marcaDaConferencia(montado)) tentativa.current = null;
    },
    para: (montado: RelatorioMontado) => {
      tentativa.current ??= { entregaId: novoId(), marca: marcaDaConferencia(montado) };
      return { entregaId: tentativa.current.entregaId, conferido: tentativa.current.marca };
    },
    esquecer: () => {
      tentativa.current = null;
    },
  };
}

function usePasso() {
  const [passo, setPasso] = useState<PassoDaEntrega>({ tipo: 'parado' });
  const endereco = passo.tipo === 'previa' ? passo.endereco : null;
  useEffect(
    () => () => {
      if (endereco !== null) URL.revokeObjectURL(endereco);
    },
    [endereco],
  );
  const falhar = (texto: string) => {
    setPasso({ tipo: 'falhou', texto });
    return null;
  };
  const fechar = () => {
    setPasso({ tipo: 'parado' });
  };
  return { passo, setPasso, falhar, fechar };
}

export function useEntregaDaVisita({ aberta, portas, edicao, reler }: Dependencias) {
  const { gestao } = useCasosDeUso();
  const { passo, setPasso, falhar, fechar } = usePasso();
  const chave = useChaveDaEntrega(gestao.novoId);
  const { id: visitaId, fazendaId } = aberta.visita;
  const recusar = (falha: FalhaDoPedidoDeGestao, semResposta: string) => {
    if (falha.codigo === 'recusado' && FALHAS_DAS_FOTOS.includes(falha.motivo)) edicao.fotos.esquecerEnviadas();
    falhar(textoDaRecusa(falha, semResposta));
  };
  const aprontar = async (): Promise<Pronto | null> => {
    if (edicao.longoDemais) return falhar(RESUMO_LONGO);
    if ((await edicao.salvador.salvarAgora()) === 'pendente') return falhar(TEXTO_NAO_SALVO);
    const relida = await reler();
    if (relida?.tipo !== 'em_partes') return falhar(SEM_SINAL);
    const montado = montarRelatorio({ ...relida.lido.fontes, hoje: gestao.hoje() });
    await edicao.fotos.preparar(fotosMarcadas(montado));
    return { montado, entregas: relida.lido.entregas };
  };
  const verPrevia = async () => {
    setPasso({ tipo: 'abrindo_previa' });
    if ((await aprontar()) === null) return;
    const previa = await portas.verPreviaDoRelatorio({ fazendaId, visitaId });
    if (!previa.ok) {
      recusar(previa.erro, 'A prévia não abriu. Tente de novo.');
      return;
    }
    const pdf = new Blob([Uint8Array.from(previa.valor)], { type: 'application/pdf' });
    setPasso({ tipo: 'previa', endereco: URL.createObjectURL(pdf) });
  };
  const conferir = async () => {
    setPasso({ tipo: 'conferindo' });
    const pronto = await aprontar();
    if (pronto === null) return;
    chave.conferir(pronto);
    if (jaEntregue(pronto)) fechar();
    else if (marcaDaConferencia(edicao.montado) !== marcaDaConferencia(pronto.montado)) falhar(RELATORIO_MUDOU);
    else setPasso({ tipo: 'confirmar', montado: pronto.montado });
  };
  const entregar = async (montado: RelatorioMontado) => {
    setPasso({ tipo: 'entregando', montado });
    const entregue = await portas.entregarRelatorioDaVisita({ fazendaId, visitaId, ...chave.para(montado) });
    const aviso = entregue.ok ? null : avisoParaConferirDeNovo(entregue.erro);
    if (aviso !== null) {
      await reler();
      falhar(aviso);
      return;
    }
    if (!entregue.ok) {
      recusar(entregue.erro, SEM_CONFIRMACAO);
      return;
    }
    chave.esquecer();
    await reler();
    fechar();
  };
  return { passo, verPrevia, conferir, entregar, fechar };
}

export type EntregaDaVisitaNaTela = ReturnType<typeof useEntregaDaVisita>;
