import type { AjusteLocalDaFazenda } from '@central/dominio';
import { useState } from 'react';
import { AvisosDoPlanejamento } from '../componentes/AvisosDoPlanejamento.tsx';
import { BalancoMensal } from '../componentes/BalancoMensal.tsx';
import { BarraDoPlanejamento } from '../componentes/BarraDoPlanejamento.tsx';
import { CartaoDaEpoca } from '../componentes/CartaoDaEpoca.tsx';
import { PesoDosLotes } from '../componentes/PesoDosLotes.tsx';
import { PremissasDaFazenda } from '../componentes/PremissasDaFazenda.tsx';
import { RecomendacaoDoConsultor } from '../componentes/RecomendacaoDoConsultor.tsx';
import { SilagemDoDeficit } from '../componentes/SilagemDoDeficit.tsx';
import type { AcoesDoPlanejamento, PlanejamentoCarregado } from '../dados/usePlanejamentoDaFazenda.ts';
import { safra } from '../exibicao.ts';
import { mensagemDaFalha } from '../textos.ts';
import { useEdicaoDoPlanejamento, type EdicaoDoPlanejamento } from './useEdicaoDoPlanejamento.ts';

export type AvisoDaAcao = { readonly tipo: 'sucesso' | 'falha'; readonly texto: string } | undefined;

type AjusteEmCurso = { readonly aberto: boolean; readonly salvando: boolean; readonly erro: string | undefined };

const AJUSTE_FECHADO: AjusteEmCurso = { aberto: false, salvando: false, erro: undefined };

type PropsDoEditor = {
  readonly carregado: PlanejamentoCarregado;
  readonly acoes: AcoesDoPlanejamento;
  readonly avisar: (aviso: AvisoDaAcao) => void;
};

function useAcoesDoDocumento(edicao: EdicaoDoPlanejamento, { carregado, acoes, avisar }: PropsDoEditor) {
  const rascunho = { premissas: edicao.premissas, recomendacao: edicao.recomendacao };
  const salvar = async () => {
    edicao.setAcao('salvando');
    const resultado = await acoes.salvar(carregado.ano, rascunho);
    edicao.setAcao('nenhuma');
    avisar(
      resultado.ok
        ? { tipo: 'sucesso', texto: 'Rascunho salvo. O balanço foi recalculado com as premissas.' }
        : { tipo: 'falha', texto: mensagemDaFalha(resultado.codigo) },
    );
  };
  const publicar = async () => {
    edicao.setAcao('publicando');
    const resultado = await acoes.publicar(carregado.ano, rascunho);
    edicao.setAcao('nenhuma');
    avisar(
      resultado.ok
        ? { tipo: 'sucesso', texto: 'Planejamento forrageiro publicado. A versão fica só leitura.' }
        : { tipo: 'falha', texto: mensagemDaFalha(resultado.codigo) },
    );
  };
  return { salvar, publicar };
}

function useAjusteDaFazenda(acoes: AcoesDoPlanejamento, avisar: (aviso: AvisoDaAcao) => void) {
  const [ajuste, setAjuste] = useState<AjusteEmCurso>(AJUSTE_FECHADO);
  const salvar = async (informado: AjusteLocalDaFazenda) => {
    setAjuste({ aberto: true, salvando: true, erro: undefined });
    const resultado = await acoes.ajustarPremissasDaFazenda(informado);
    if (!resultado.ok) {
      setAjuste({ aberto: true, salvando: false, erro: mensagemDaFalha(resultado.codigo) });
      return;
    }
    setAjuste(AJUSTE_FECHADO);
    avisar({ tipo: 'sucesso', texto: 'Ajuste da fazenda salvo. O balanço foi recalculado.' });
  };
  return {
    ajuste,
    abrir: () => {
      setAjuste({ aberto: true, salvando: false, erro: undefined });
    },
    cancelar: () => {
      setAjuste(AJUSTE_FECHADO);
    },
    salvar,
  };
}

function CabecalhoDoPlanejamento({ ano }: { readonly ano: number }) {
  return (
    <div className="flex flex-col gap-1 pt-2">
      <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Pastagem · sobra ou falta capim · t de matéria seca
      </p>
      <h2 id="titulo-do-planejamento" className="font-display text-titulo-1 font-semibold text-foreground">
        {`Planejamento forrageiro ${safra(ano)}`}
      </h2>
    </div>
  );
}

function BalancoDasEpocas({
  planejamento,
  ano,
}: {
  readonly planejamento: PlanejamentoCarregado['planejamento'];
  readonly ano: number;
}) {
  const primeiroMes = planejamento.epocas.aguas.meses[0] ?? planejamento.premissasDaFazenda.mesDeInicioDasAguas.valor;
  return (
    <div className="flex flex-wrap gap-4">
      {(['aguas', 'seca'] as const).map((epoca) => (
        <CartaoDaEpoca
          key={epoca}
          epoca={epoca}
          balanco={planejamento.balanco[epoca]}
          periodo={planejamento.epocas[epoca]}
          ano={ano}
          primeiroMes={primeiroMes}
        />
      ))}
    </div>
  );
}

function PremissasPorRecalcular() {
  return (
    <p
      role="status"
      className="border-l-3 border-status-info bg-status-info-soft px-3 py-2 text-sm leading-5 text-status-info"
    >
      Premissas dos lotes alteradas: salve o rascunho para recalcular o balanço e o mês de saída.
    </p>
  );
}

export function EditorDoPlanejamento(props: PropsDoEditor) {
  const { carregado } = props;
  const { planejamento, ano } = carregado;
  const edicao = useEdicaoDoPlanejamento(carregado);
  const documento = useAcoesDoDocumento(edicao, props);
  const ajuste = useAjusteDaFazenda(props.acoes, props.avisar);
  return (
    <div className="flex flex-col gap-6">
      <CabecalhoDoPlanejamento ano={ano} />
      <BarraDoPlanejamento
        documento={`Planejamento forrageiro ${safra(ano)}`}
        estado={edicao.barra}
        aoSalvar={() => void documento.salvar()}
        aoPublicar={() => void documento.publicar()}
        aoEditar={edicao.editar}
      />
      <AvisosDoPlanejamento planejamento={planejamento} />
      <BalancoDasEpocas planejamento={planejamento} ano={ano} />
      <BalancoMensal meses={planejamento.balancoMensal} carga={planejamento.cargaSuporteMensal} />
      <div className="flex flex-wrap gap-4">
        <SilagemDoDeficit balanco={planejamento.balanco} premissas={planejamento.premissasDaFazenda} />
        <RecomendacaoDoConsultor
          modo={edicao.modo}
          texto={edicao.recomendacao}
          aoEscrever={edicao.escreverRecomendacao}
        />
      </div>
      <PremissasDaFazenda
        premissas={planejamento.premissasDaFazenda}
        pastos={planejamento.pastos}
        diasDasAguas={planejamento.epocas.aguas.diasDaEpoca}
        podeAjustar={carregado.permissoes.editar}
        editando={ajuste.ajuste.aberto}
        salvando={ajuste.ajuste.salvando}
        erro={ajuste.ajuste.erro}
        aoAbrirEdicao={ajuste.abrir}
        aoCancelar={ajuste.cancelar}
        aoSalvar={(informado) => void ajuste.salvar(informado)}
      />
      {edicao.premissasAlteradas ? <PremissasPorRecalcular /> : null}
      <PesoDosLotes
        lotes={planejamento.lotes}
        curvas={planejamento.curvasDeGanho}
        escolhidas={edicao.escolhidas}
        modo={edicao.modo}
        aoEscolher={edicao.escolherCurva}
      />
    </div>
  );
}
