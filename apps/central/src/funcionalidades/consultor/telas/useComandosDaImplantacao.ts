import type { EnvioDaGestao } from '@central/aplicacao';
import type { ComandoDaImplantacao } from '@central/dominio';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { textoDaFalha, type SituacaoDoEnvio } from '../../comum';
import type { ImplantacaoDaFazenda, LoteDaImplantacao, OpcaoComId, PastoDaImplantacao } from '../tipos.ts';

type Pedido<C> = { readonly chave: string; readonly id: string; readonly comando: C };
type Envio<C> = {
  readonly canal: (pedido: Pedido<C>) => EnvioDaGestao;
  readonly id: string;
  readonly comando: C;
  readonly rotulo: string;
};

export type PastoDoFormulario = { readonly nome: string; readonly retiroId: string; readonly areaHa: number };

function useEnvioEmOrdem() {
  const { gestao } = useCasosDeUso();
  const chaves = useRef(new Map<string, string>());
  const [situacao, setSituacao] = useState<SituacaoDoEnvio>({ tipo: 'parado' });
  const enviar = async <C>({ canal, id, comando, rotulo }: Envio<C>): Promise<boolean> => {
    const conteudo = JSON.stringify({ id, comando });
    const chave = chaves.current.get(conteudo) ?? gestao.novoId();
    chaves.current.set(conteudo, chave);
    setSituacao({ tipo: 'enviando' });
    const resultado = await canal({ chave, id, comando });
    if (!resultado.ok) {
      setSituacao({ tipo: 'falhou', texto: `${rotulo}: ${textoDaFalha(resultado.erro)}` });
      return false;
    }
    chaves.current.delete(conteudo);
    setSituacao({ tipo: 'gravado' });
    return true;
  };
  return { situacao, enviar, novoId: () => gestao.novoId() };
}

type Contexto = {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly avisar: (mensagem: string) => void;
  readonly atualizar: () => void;
};

function useSalvarLotes(contexto: Contexto, enviar: ReturnType<typeof useEnvioEmOrdem>['enviar']) {
  const { consultor } = useCasosDeUso();
  const { implantacao } = contexto;
  const salvos = useRef(new Set(implantacao.lotes.map(({ id }) => id)));
  const salvarLote = (lote: LoteDaImplantacao) => {
    const { id, nome, pasto, categoria, cabecas } = lote;
    return enviar({
      canal: consultor.enviarImplantacao,
      id,
      comando: {
        tipo: 'criar_lote',
        lote: { id, fazendaId: implantacao.fazendaId, nome, pastoId: pasto, categoriaId: categoria, cabecas },
      },
      rotulo: nome.trim() === '' ? 'Lote sem nome' : nome,
    });
  };
  const salvarLotes = async (lotes: ReadonlyArray<LoteDaImplantacao>): Promise<void> => {
    if (implantacao.origem === 'exemplo') {
      contexto.avisar('Os lotes não foram salvos.');
      return;
    }
    const [proximo, ...resto] = lotes.filter(({ id }) => !salvos.current.has(id));
    if (proximo === undefined) {
      contexto.atualizar();
      return;
    }
    if (!(await salvarLote(proximo))) return;
    salvos.current.add(proximo.id);
    await salvarLotes(resto);
  };
  return salvarLotes;
}

export function useComandosDaImplantacao(contexto: Contexto) {
  const { consultor } = useCasosDeUso();
  const { situacao, enviar, novoId } = useEnvioEmOrdem();
  const salvarLotes = useSalvarLotes(contexto, enviar);
  const { implantacao, avisar, atualizar } = contexto;
  const deExemplo = implantacao.origem === 'exemplo';
  const { fazendaId } = implantacao;

  const adicionarRetiro = async (nome: string): Promise<OpcaoComId | null> => {
    const retiro = { id: novoId(), nome };
    if (deExemplo) {
      avisar('O retiro só aparece nesta tela.');
      return retiro;
    }
    const comando: ComandoDaImplantacao = { tipo: 'criar_retiro', retiro: { ...retiro, fazendaId } };
    const ok = await enviar({ canal: consultor.enviarImplantacao, id: retiro.id, comando, rotulo: nome });
    if (ok) atualizar();
    return ok ? retiro : null;
  };

  const adicionarPasto = async (pasto: PastoDoFormulario): Promise<PastoDaImplantacao | null> => {
    const novo = { id: novoId(), nome: pasto.nome, retiro: pasto.retiroId, areaHa: pasto.areaHa, capacidadeUa: null };
    if (deExemplo) {
      avisar('O pasto só aparece nesta tela.');
      return novo;
    }
    const comando = { ...pasto, fazendaId };
    const ok = await enviar({ canal: consultor.enviarPasto, id: novo.id, comando, rotulo: pasto.nome });
    if (ok) atualizar();
    return ok ? novo : null;
  };

  return { situacao, adicionarRetiro, adicionarPasto, salvarLotes, novoId };
}
