import type { EnvioDaGestao } from '@central/aplicacao';
import type { ComandoDaImplantacao, ComposicaoDoLoteDaImplantacao } from '@central/dominio';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { textoDaFalha, type SituacaoDoEnvio } from '../../comum';
import type { CochoDigitado } from '../componentes/EtapaDosCochos.tsx';
import type { SaldoInicialDigitado } from '../componentes/EtapaDoEstoque.tsx';
import type { CodigoDoDono, DonoPorEmail, DonoSemEmail } from '../componentes/EtapasDoDonoEDaAbertura.tsx';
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
  const falhar = (texto: string) => {
    setSituacao({ tipo: 'falhou', texto });
  };
  return { situacao, enviar, falhar, novoId: () => gestao.novoId() };
}

type EnvioEmOrdem = ReturnType<typeof useEnvioEmOrdem>;

type Contexto = {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly avisar: (mensagem: string) => void;
  readonly atualizar: () => void;
};

export function composicaoParaEnviar(lote: LoteDaImplantacao): ReadonlyArray<ComposicaoDoLoteDaImplantacao> {
  return lote.composicao.map((linha) => ({
    categoriaId: linha.categoria,
    cabecas: linha.cabecas,
    era: linha.era === '' ? null : `${linha.era}-01`,
    eraEstimada: linha.era === '' || linha.eraEstimada,
    racaId: linha.raca === '' ? null : linha.raca,
  }));
}

function useSalvarLotes(contexto: Contexto, enviar: ReturnType<typeof useEnvioEmOrdem>['enviar']) {
  const { consultor } = useCasosDeUso();
  const { implantacao } = contexto;
  const salvos = useRef(new Set(implantacao.lotes.map(({ id }) => id)));
  const salvarLote = (lote: LoteDaImplantacao) => {
    const { id, nome, pasto } = lote;
    const composicao = composicaoParaEnviar(lote);
    const cabecas = composicao.reduce((soma, linha) => soma + linha.cabecas, 0);
    return enviar({
      canal: consultor.enviarImplantacao,
      id,
      comando: {
        tipo: 'criar_lote',
        lote: {
          id,
          fazendaId: implantacao.fazendaId,
          nome,
          pastoId: pasto,
          categoriaId: composicao[0]?.categoriaId ?? '',
          cabecas,
          composicao,
        },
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

function useComandosDaEstrutura(contexto: Contexto, { enviar, novoId }: EnvioEmOrdem) {
  const { consultor, gestao } = useCasosDeUso();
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

  const cadastrarCocho = async (cocho: CochoDigitado): Promise<void> => {
    const gerir = gestao.gerirEstrutura;
    if (deExemplo || gerir === undefined) {
      avisar('O cocho não foi cadastrado.');
      return;
    }
    const comando = { tipo: 'salvar_cocho' as const, fazendaId, ...cocho, modo: 'criar' as const };
    const canal = (pedido: { readonly chave: string; readonly comando: typeof comando }) =>
      gerir({ chave: pedido.chave, id: pedido.chave, comando: pedido.comando });
    if (await enviar({ canal, id: `cocho:${cocho.pastoId}`, comando, rotulo: cocho.nome })) atualizar();
  };

  return { adicionarRetiro, adicionarPasto, cadastrarCocho };
}

function useComandosDoDonoEDaAbertura(contexto: Contexto, { enviar, falhar }: EnvioEmOrdem) {
  const { consultor } = useCasosDeUso();
  const { implantacao, avisar, atualizar } = contexto;
  const deExemplo = implantacao.origem === 'exemplo';
  const { fazendaId } = implantacao;

  const convidarDono = async (dono: DonoPorEmail): Promise<void> => {
    if (deExemplo) {
      avisar('O dono não foi convidado.');
      return;
    }
    const enviado = await enviar({
      canal: (pedido) => consultor.conviteDeAdmin.convidarPorEmail({ id: pedido.chave, fazendaId, ...dono }),
      id: `dono:${fazendaId}`,
      comando: dono,
      rotulo: dono.nome,
    });
    if (enviado) atualizar();
  };

  const criarDonoSemEmail = async (dono: DonoSemEmail): Promise<CodigoDoDono | null> => {
    if (deExemplo) {
      avisar('O dono não foi criado.');
      return null;
    }
    const pedido = dono.nomeDeUsuario === '' ? { fazendaId, nome: dono.nome } : { fazendaId, ...dono };
    const criado = await consultor.conviteDeAdmin.criarSemEmail(pedido);
    if (!criado.ok) {
      falhar(`${dono.nome}: ${textoDaFalha(criado.erro)}`);
      return null;
    }
    atualizar();
    return criado.valor;
  };

  const abrir = async (): Promise<void> => {
    if (deExemplo) {
      avisar('A fazenda não foi aberta.');
      return;
    }
    const aberta = await enviar({
      canal: (pedido) => consultor.abrirFazenda({ chave: pedido.chave, fazendaId }),
      id: fazendaId,
      comando: { abrir: fazendaId },
      rotulo: 'Abrir a fazenda',
    });
    if (aberta) atualizar();
  };

  return { convidarDono, criarDonoSemEmail, abrir };
}

function useComandoDoSaldoInicial(contexto: Contexto, { enviar }: EnvioEmOrdem) {
  const { consultor } = useCasosDeUso();
  const { implantacao, avisar, atualizar } = contexto;
  const { fazendaId } = implantacao;
  return async (saldo: SaldoInicialDigitado): Promise<void> => {
    if (implantacao.origem === 'exemplo') {
      avisar('O saldo inicial não foi gravado.');
      return;
    }
    const gravado = await enviar({
      canal: (pedido) => consultor.gravarSaldoInicial({ chave: pedido.chave, fazendaId, ...saldo }),
      id: `saldo:${saldo.insumoId}`,
      comando: saldo,
      rotulo: 'Saldo inicial',
    });
    if (gravado) atualizar();
  };
}

export function useComandosDaImplantacao(contexto: Contexto) {
  const envio = useEnvioEmOrdem();
  const salvarLotes = useSalvarLotes(contexto, envio.enviar);
  return {
    situacao: envio.situacao,
    salvarLotes,
    gravarSaldoInicial: useComandoDoSaldoInicial(contexto, envio),
    novoId: envio.novoId,
    ...useComandosDaEstrutura(contexto, envio),
    ...useComandosDoDonoEDaAbertura(contexto, envio),
  };
}
