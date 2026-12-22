import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import { montarRelatorio, type RelatorioMontado } from '@central/dominio';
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
const SEM_SINAL = 'Sem sinal. Seu texto continua aqui. Tente de novo quando conectar.';
const SEM_CONFIRMACAO =
  'O servidor não confirmou a entrega. Tente de novo: se ela já foi feita, não sai uma segunda versão.';
const FALHAS_DAS_FOTOS = ['foto_indisponivel', 'fotos_sem_reducao'];
const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  foto_indisponivel: 'Uma das fotos marcadas não abriu. Tente de novo ou desmarque a foto.',
  fotos_sem_reducao: 'As fotos não foram preparadas. Tente de novo ou desmarque algumas.',
  resumo_obrigatorio: 'Escreva o resumo para entregar',
  visita_sem_checkout: 'O check-out desta visita ainda não chegou ao servidor.',
};

function textoDaRecusa(falha: FalhaDoPedidoDeGestao, semResposta: string): string {
  if (falha.codigo === 'sem_permissao') return 'O seu papel não permite esta ação.';
  if (falha.codigo === 'recusado') return TEXTO_DA_RECUSA[falha.motivo] ?? 'O servidor recusou. Atualize a tela.';
  return semResposta;
}

function fotosMarcadas({ vimos }: RelatorioMontado) {
  return vimos.flatMap(({ fotos }) => fotos).filter(({ vai }) => vai);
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
  return { passo, setPasso, falhar };
}

export function useEntregaDaVisita({ aberta, portas, edicao, reler }: Dependencias) {
  const { gestao } = useCasosDeUso();
  const { passo, setPasso, falhar } = usePasso();
  const entregaId = useRef<string | null>(null);
  const { id: visitaId, fazendaId } = aberta.visita;
  const recusar = (falha: FalhaDoPedidoDeGestao, semResposta: string) => {
    if (falha.codigo === 'recusado' && FALHAS_DAS_FOTOS.includes(falha.motivo)) edicao.fotos.esquecerEnviadas();
    falhar(textoDaRecusa(falha, semResposta));
  };
  const aprontar = async (): Promise<RelatorioMontado | null> => {
    if ((await edicao.salvador.salvarAgora()) === 'pendente') return falhar(TEXTO_NAO_SALVO);
    const relida = await reler();
    if (relida?.tipo !== 'em_partes') return falhar(SEM_SINAL);
    const montado = montarRelatorio({ ...relida.lido.fontes, hoje: gestao.hoje() });
    await edicao.fotos.preparar(fotosMarcadas(montado));
    return montado;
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
    const montado = await aprontar();
    if (montado !== null) setPasso({ tipo: 'confirmar', montado });
  };
  const entregar = async (montado: RelatorioMontado) => {
    setPasso({ tipo: 'entregando', montado });
    entregaId.current ??= gestao.novoId();
    const entregue = await portas.entregarRelatorioDaVisita({ fazendaId, visitaId, entregaId: entregaId.current });
    if (!entregue.ok) {
      recusar(entregue.erro, SEM_CONFIRMACAO);
      return;
    }
    entregaId.current = null;
    await reler();
    setPasso({ tipo: 'parado' });
  };
  return {
    passo,
    verPrevia,
    conferir,
    entregar,
    fechar: () => {
      setPasso({ tipo: 'parado' });
    },
  };
}

export type EntregaDaVisitaNaTela = ReturnType<typeof useEntregaDaVisita>;
