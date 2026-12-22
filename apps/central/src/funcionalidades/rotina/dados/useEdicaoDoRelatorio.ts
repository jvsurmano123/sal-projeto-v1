import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import {
  montarRelatorio,
  situacaoDoResumo,
  type EscolhaDeFoto,
  type RelatorioDaVisita,
  type RelatorioMontado,
} from '@central/dominio';
import { useEffect, useMemo, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { criarEnvioDoRelatorio } from './envioDoRelatorio.ts';
import { criarFotosDaVisita } from './fotosDaVisita.ts';
import { resumoPassouDoLimite } from './limiteDoResumo.ts';
import { useObservavel } from './observavel.ts';
import type { PortasDoRelatorio } from './portasDoRelatorio.ts';
import { criarGuardaDoRascunho, type Rascunho } from './rascunhoDoResumo.ts';
import { criarSalvadorDoResumo } from './salvadorDoResumo.ts';
import type { VisitaAberta, VisitaComRelatorio } from './useVisitaAberta.ts';

type Props = {
  readonly aberta: VisitaComRelatorio;
  readonly portas: PortasDoRelatorio;
  readonly reler: () => Promise<VisitaAberta>;
};

function relatorioVazio({ visita }: VisitaComRelatorio): RelatorioDaVisita {
  const { id, fazendaId } = visita;
  return { id, fazendaId, versao: 0, resumo: null, fotos: [], atualizadoPor: '', atualizadoEm: '' };
}

function montarComEdicao(
  aberta: VisitaComRelatorio,
  hoje: string,
  escolhas: ReadonlyMap<string, boolean>,
): RelatorioMontado {
  const { fontes } = aberta.lido;
  if (escolhas.size === 0) return montarRelatorio({ ...fontes, hoje });
  const guardado = fontes.guardado ?? relatorioVazio(aberta);
  const fotos: ReadonlyArray<EscolhaDeFoto> = [
    ...guardado.fotos.filter(({ fotoId }) => !escolhas.has(fotoId)),
    ...[...escolhas].map(([fotoId, vai]) => ({ fotoId, vai })),
  ];
  return montarRelatorio({ ...fontes, guardado: { ...guardado, fotos }, hoje });
}

function comTexto(montado: RelatorioMontado, texto: string, observacoes: string): RelatorioMontado {
  return { ...montado, resumo: { texto, situacao: situacaoDoResumo(texto, observacoes) } };
}

function useControles({ aberta, portas, reler }: Props) {
  const { gestao } = useCasosDeUso();
  const [controles] = useState(() => {
    const { id: visitaId, fazendaId } = aberta.visita;
    const enviar = criarEnvioDoRelatorio({ canal: portas.enviarRelatorioDaVisita, novoId: gestao.novoId, visitaId });
    const salvador = criarSalvadorDoResumo({
      enviar,
      guarda: criarGuardaDoRascunho(visitaId, aberta.usuario.id),
      reler: async () => {
        const relida = await reler();
        if (relida?.tipo !== 'em_partes') return null;
        const guardado = relida.lido.fontes.guardado?.resumo ?? null;
        return { guardado };
      },
    });
    const fotos = criarFotosDaVisita({
      chave: { visitaId, fazendaId },
      abrirEnderecos: portas.abrirFotosDaVisita,
      guardar: portas.guardarFotoDoRelatorio,
    });
    return { enviar, salvador, fotos };
  });
  const { salvador, fotos } = controles;
  useEffect(() => {
    const salvar = () => {
      if (salvador.ler().rascunho !== null) void salvador.salvarAgora();
    };
    salvar();
    window.addEventListener('online', salvar);
    return () => {
      window.removeEventListener('online', salvar);
      salvar();
      fotos.fechar();
    };
  }, [salvador, fotos]);
  return controles;
}

function useEscolhaDasFotos(enviar: ReturnType<typeof criarEnvioDoRelatorio>, reler: Props['reler']) {
  const [escolhas, setEscolhas] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [falha, setFalha] = useState<FalhaDoPedidoDeGestao | null>(null);
  const escolher = async (fotoId: string, escolha: 'vai' | 'fica') => {
    const vai = escolha === 'vai';
    setFalha(null);
    setEscolhas((antes) => new Map([...antes, [fotoId, vai]]));
    const enviado = await enviar({ tipo: 'escolher_fotos', escolhas: [{ fotoId, vai }] });
    if (enviado.ok) await reler();
    else setFalha(enviado.erro);
    setEscolhas((antes) =>
      antes.get(fotoId) === vai ? new Map([...antes].filter(([outra]) => outra !== fotoId)) : antes,
    );
  };
  return { escolhas, falha, escolher };
}

function pendencia(rascunho: Rascunho | null) {
  const pendente = rascunho !== null && rascunho.texto !== rascunho.lido;
  return { pendente, longoDemais: pendente && resumoPassouDoLimite(rascunho.texto) };
}

export function useEdicaoDoRelatorio(props: Props) {
  const { aberta, reler } = props;
  const { gestao } = useCasosDeUso();
  const { enviar, salvador, fotos } = useControles(props);
  const { rascunho, envio } = useObservavel(salvador);
  const fotosNaTela = useObservavel(fotos);
  const { escolhas, falha, escolher } = useEscolhaDasFotos(enviar, reler);
  const hoje = gestao.hoje();
  const doServidor = useMemo(() => montarComEdicao(aberta, hoje, escolhas), [aberta, hoje, escolhas]);
  const texto = rascunho?.texto ?? doServidor.resumo.texto;
  const montado = comTexto(doServidor, texto, aberta.visita.relatorio);
  const guardado = aberta.lido.fontes.guardado?.resumo ?? null;
  return {
    montado,
    salvador,
    envio,
    fotos,
    fotosNaTela,
    falhaDaFoto: falha,
    salvandoFoto: escolhas.size > 0,
    escolherFoto: escolher,
    salvoEm: rascunho === null && guardado !== null ? (aberta.lido.fontes.guardado?.atualizadoEm ?? null) : null,
    ...pendencia(rascunho),
    escrever: (novo: string) => {
      salvador.escrever(novo, guardado);
    },
  };
}

export type EdicaoDoRelatorio = ReturnType<typeof useEdicaoDoRelatorio>;
