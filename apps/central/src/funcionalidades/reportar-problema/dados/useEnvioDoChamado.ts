import { dadosTecnicosSemSegredo, rotaSemSegredo, sucesso, type Resultado } from '@central/dominio';
import { useRef, useState } from 'react';
import type { CapturaDaTela, FalhaDoChamado, PortasDoReportarProblema } from '../portas.ts';
import { TEXTO_SEM_INTERNET, textoDaFalhaDoChamado } from '../textos.ts';

export type SituacaoDoEnvioDoChamado =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'enviado' }
  | { readonly tipo: 'falhou'; readonly texto: string };

export type RascunhoDoChamado = {
  readonly descricao: string;
  readonly rota: string;
  readonly captura: CapturaDaTela | null;
};

type Tentativa = {
  readonly conteudo: string;
  readonly chave: string;
  readonly chamadoId: string;
  readonly capturaId: string;
  readonly aberto: 'sim' | 'nao';
};

function conteudoDo(rascunho: RascunhoDoChamado): string {
  return JSON.stringify({ descricao: rascunho.descricao.trim(), rota: rascunho.rota });
}

function novaTentativa(portas: PortasDoReportarProblema, conteudo: string): Tentativa {
  return { conteudo, chave: portas.novoId(), chamadoId: portas.novoId(), capturaId: portas.novoId(), aberto: 'nao' };
}

function tentativaPara(
  portas: PortasDoReportarProblema,
  anterior: Tentativa | null,
  rascunho: RascunhoDoChamado,
): Tentativa {
  const conteudo = conteudoDo(rascunho);
  if (anterior !== null && (anterior.aberto === 'sim' || anterior.conteudo === conteudo)) return anterior;
  return novaTentativa(portas, conteudo);
}

function abrirChamado(
  portas: PortasDoReportarProblema,
  tentativa: Tentativa,
  rascunho: RascunhoDoChamado,
): Promise<Resultado<null, FalhaDoChamado>> {
  return portas.canal.abrir({
    chave: tentativa.chave,
    id: tentativa.chamadoId,
    rota: rotaSemSegredo(rascunho.rota),
    descricao: rascunho.descricao.trim(),
    dadosTecnicos: dadosTecnicosSemSegredo(portas.aparelho.lerDadosTecnicos()),
  });
}

function guardarCaptura(
  portas: PortasDoReportarProblema,
  tentativa: Tentativa,
  captura: CapturaDaTela | null,
): Promise<Resultado<null, FalhaDoChamado>> {
  if (captura === null) return Promise.resolve(sucesso(null));
  return portas.canal.guardarCaptura({
    id: tentativa.capturaId,
    chamadoId: tentativa.chamadoId,
    jpegBase64: captura.jpegBase64,
  });
}

export function useEnvioDoChamado(portas: PortasDoReportarProblema, aoEnviar: () => void) {
  const [situacao, setSituacao] = useState<SituacaoDoEnvioDoChamado>({ tipo: 'parado' });
  const guardada = useRef<Tentativa | null>(null);

  const falhar = (falha: FalhaDoChamado) => {
    setSituacao({ tipo: 'falhou', texto: textoDaFalhaDoChamado(falha) });
  };

  const enviar = async (rascunho: RascunhoDoChamado) => {
    if (portas.aparelho.lerDadosTecnicos().conexao === 'offline') {
      setSituacao({ tipo: 'falhou', texto: TEXTO_SEM_INTERNET });
      return;
    }
    const tentativa = tentativaPara(portas, guardada.current, rascunho);
    guardada.current = tentativa;
    setSituacao({ tipo: 'enviando' });
    if (tentativa.aberto === 'nao') {
      const aberto = await abrirChamado(portas, tentativa, rascunho);
      if (!aberto.ok) {
        falhar(aberto.erro);
        return;
      }
      guardada.current = { ...tentativa, aberto: 'sim' };
    }
    const anexo = await guardarCaptura(portas, tentativa, rascunho.captura);
    if (!anexo.ok) {
      falhar(anexo.erro);
      return;
    }
    guardada.current = null;
    setSituacao({ tipo: 'enviado' });
    aoEnviar();
  };

  return {
    situacao,
    enviar: (rascunho: RascunhoDoChamado) => {
      void enviar(rascunho);
    },
  };
}
