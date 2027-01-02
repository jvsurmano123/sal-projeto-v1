import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, MolduraDaPagina, useFazendaDaSessao } from '../../casca';
import { ConteudoDaLeitura, useFazendasDaCarteira } from '../../comum';
import { FiltroDasAcoes, filtrarAcoes, type FiltroDeAcoes } from '../componentes/FiltroDasAcoes.tsx';
import { FormularioDaAcao } from '../componentes/FormularioDaAcao.tsx';
import { ListaDeAcoes, type PapelNaLista } from '../componentes/ListaDeAcoes.tsx';
import { SoUmRegistro, useRegistroDoEndereco } from '../componentes/SoUmRegistro.tsx';
import { useAcoes } from '../dados/leituras.ts';

export const prancheta = 'T-107' as const;

function AcoesFiltradas(props: {
  readonly leitura: ReturnType<typeof useAcoes>;
  readonly papel: PapelNaLista;
  readonly nomeDaFazenda: (id: string) => string;
}) {
  const { gestao } = useCasosDeUso();
  const [filtro, setFiltro] = useState<FiltroDeAcoes>('abertas');
  const { id, verTodos } = useRegistroDoEndereco('acao');
  return (
    <>
      <ConteudoDaLeitura leitura={props.leitura} rotulo="Carregando as ações">
        {(acoes) => (
          <>
            {id === null ? (
              <FiltroDasAcoes ativo={filtro} acoes={acoes} hoje={gestao.hoje()} aoMudar={setFiltro} />
            ) : (
              <SoUmRegistro
                texto="Mostrando só a ação que você abriu."
                rotulo="Ver todas as ações"
                aoVerTodos={verTodos}
              />
            )}
            <ListaDeAcoes
              acoes={id === null ? filtrarAcoes(acoes, filtro, gestao.hoje()) : acoes.filter((acao) => acao.id === id)}
              papel={props.papel}
              nomeDaFazenda={props.nomeDaFazenda}
              aoGravar={props.leitura.atualizar}
            />
          </>
        )}
      </ConteudoDaLeitura>
    </>
  );
}

export function TelaAcoes() {
  const leitura = useAcoes(null);
  const { nomeDaFazenda } = useFazendasDaCarteira();
  const [formulario, setFormulario] = useState<'aberto' | 'fechado'>('fechado');
  const fechar = () => {
    setFormulario('fechado');
  };
  return (
    <MolduraDaPagina>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <CabecalhoDaPagina sobretitulo="Rotina" titulo="Ações">
          Plano de ação de toda a carteira · a fazenda marca como feita, você valida.
        </CabecalhoDaPagina>
        <Botao
          onClick={() => {
            setFormulario('aberto');
          }}
        >
          + Nova ação
        </Botao>
      </div>
      <AcoesFiltradas leitura={leitura} papel="consultor" nomeDaFazenda={nomeDaFazenda} />
      {formulario === 'aberto' ? (
        <FormularioDaAcao
          aoFechar={fechar}
          aoGravar={() => {
            fechar();
            leitura.atualizar();
          }}
        />
      ) : null}
    </MolduraDaPagina>
  );
}

export function TelaAcoesDaFazenda() {
  const { fazendaId, nome, papel } = useFazendaDaSessao();
  const leitura = useAcoes(fazendaId);
  const [formulario, setFormulario] = useState<'aberto' | 'fechado'>('fechado');
  const fechar = () => {
    setFormulario('fechado');
  };
  const cria = papel === 'dono_cliente' || papel === 'admin' || papel === 'gerente';
  return (
    <MolduraDaPagina>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <CabecalhoDaPagina sobretitulo={nome} titulo="Ações">
          O que foi combinado com o consultor. Marque feita; ele confere e valida.
        </CabecalhoDaPagina>
        {cria ? (
          <Botao
            onClick={() => {
              setFormulario('aberto');
            }}
          >
            + Nova ação
          </Botao>
        ) : null}
      </div>
      <AcoesFiltradas leitura={leitura} papel={papel === 'leitura' ? 'so_ver' : 'fazenda'} nomeDaFazenda={() => nome} />
      {formulario === 'aberto' ? (
        <FormularioDaAcao
          origem={{ fazendaId, origem: 'avulsa', origemId: null, titulo: '' }}
          aoFechar={fechar}
          aoGravar={() => {
            fechar();
            leitura.atualizar();
          }}
        />
      ) : null}
    </MolduraDaPagina>
  );
}
