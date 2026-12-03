import type { DadosDasMetasDaTelaDePlanos, IndicadorDeMetaDaTelaDePlanos } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoSimulado } from '../componentes/AvisoSimulado.tsx';
import { DialogoDeEntregaDasMetas, DialogoDeMetaOpcional } from '../componentes/DialogosDeMetas.tsx';
import { SerieDeMeta } from '../componentes/SerieDeMeta.tsx';
import { TabelaDeMetas } from '../componentes/TabelaDeMetas.tsx';

export const prancheta = 'T-242' as const;

type Dialogo = 'opcional' | 'entregar' | 'nenhum';

function metaOpcional(escolhida: { readonly id: string; readonly nome: string }): IndicadorDeMetaDaTelaDePlanos {
  return {
    id: escolhida.id,
    nome: escolhida.nome,
    tipo: 'opcional',
    realizado: 'sem pesagem',
    realizadoEstimado: 'nao',
    sugestao: '—',
    acordado: null,
    situacao: { estado: 'estimated', palavra: 'Sem base para o semáforo' },
    serie: null,
  };
}

function CabecalhoDasMetas(props: {
  readonly conteudo: DadosDasMetasDaTelaDePlanos;
  readonly aoAbrir: (dialogo: Dialogo) => void;
  readonly aoPublicar: () => void;
}) {
  const { conteudo } = props;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border border-border bg-card p-4">
      <div className="flex max-w-2xl flex-col gap-1">
        <h3 className="font-semibold">
          {conteudo.titulo} <span className="text-[13px] font-semibold text-status-info">· {conteudo.estado}</span>
        </h3>
        <p className="text-[13px] text-muted-foreground">{conteudo.descricao}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Botao
          variante="secundario"
          onClick={() => {
            props.aoAbrir('opcional');
          }}
        >
          + Meta opcional
        </Botao>
        <Botao
          variante="secundario"
          onClick={() => {
            props.aoAbrir('entregar');
          }}
        >
          Entregar para acordo
        </Botao>
        <Botao onClick={props.aoPublicar}>Publicar acordadas</Botao>
      </div>
    </div>
  );
}

function Corpo({ conteudo }: { readonly conteudo: DadosDasMetasDaTelaDePlanos }) {
  const [indicadores, setIndicadores] = useState(conteudo.indicadores);
  const [abertoId, setAbertoId] = useState(conteudo.indicadores.find((item) => item.serie !== null)?.id ?? '');
  const [dialogo, setDialogo] = useState<Dialogo>('nenhum');
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  const aberto = indicadores.find((item) => item.id === abertoId);
  const encerrar = () => {
    setDialogo('nenhum');
    setSimulado('sim');
  };
  return (
    <>
      <CabecalhoDasMetas
        conteudo={conteudo}
        aoAbrir={setDialogo}
        aoPublicar={() => {
          setSimulado('sim');
        }}
      />
      <TabelaDeMetas
        indicadores={indicadores}
        abertoId={abertoId}
        anoRealizado={conteudo.anoRealizado}
        anoAcordado={conteudo.anoAcordado}
        aoAbrir={setAbertoId}
      />
      {aberto === undefined ? null : (
        <SerieDeMeta
          indicador={aberto}
          ano={conteudo.anoRealizado}
          faixas={conteudo.faixas}
          observacao={conteudo.observacao}
        />
      )}
      <AvisoSimulado ativo={simulado} />
      {dialogo === 'opcional' ? (
        <DialogoDeMetaOpcional
          opcoes={conteudo.opcionaisDisponiveis}
          aoFechar={() => {
            setDialogo('nenhum');
          }}
          aoConfirmar={(escolhida) => {
            if (escolhida !== undefined && !indicadores.some((item) => item.id === escolhida.id)) {
              setIndicadores((atual) => [...atual, metaOpcional(escolhida)]);
            }
            encerrar();
          }}
        />
      ) : null}
      {dialogo === 'entregar' ? (
        <DialogoDeEntregaDasMetas
          aoFechar={() => {
            setDialogo('nenhum');
          }}
          aoConfirmar={encerrar}
        />
      ) : null}
    </>
  );
}

export function TelaMetas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.planos.metas);
  return (
    <PaginaDaAba titulo="Metas" leitura={leitura}>
      {(conteudo) => <Corpo conteudo={conteudo} />}
    </PaginaDaAba>
  );
}
