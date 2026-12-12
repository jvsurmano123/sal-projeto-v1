import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, CAMINHOS_DA_MAXIMA, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Filtros, useLeitura, Vazio } from '../../comum';
import { DetalheDoChamado } from '../componentes/DetalheDoChamado.tsx';
import { FilaDeChamados } from '../componentes/FilaDeChamados.tsx';
import { filaDoSuporte, OPCOES_DO_FILTRO, textoDoContador, textoDoVazio } from '../componentes/fila.ts';
import type { ChamadoDoSuporte, FiltroDosChamados } from '../tipos.ts';

function FilaDoSuporte(props: {
  readonly chamados: ReadonlyArray<ChamadoDoSuporte>;
  readonly aoResponder: () => void;
}) {
  const [filtro, setFiltro] = useState<FiltroDosChamados>('abertos');
  const { chamadoId } = useParams();
  const navegar = useNavigate();
  const fila = filaDoSuporte(props.chamados, filtro);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Filtros rotulo="Situação do chamado" opcoes={OPCOES_DO_FILTRO} ativo={filtro} aoMudar={setFiltro} />
        <p role="status" className="text-sm text-muted-foreground tabular-nums">
          {textoDoContador(props.chamados)}
        </p>
      </div>
      {fila.length === 0 ? (
        <Vazio titulo={textoDoVazio(filtro)}>Quando alguém usar o "Reportar problema", o chamado aparece aqui.</Vazio>
      ) : (
        <FilaDeChamados chamados={fila} />
      )}
      {chamadoId === undefined ? null : (
        <DetalheDoChamado
          chamado={props.chamados.find(({ id }) => id === chamadoId)}
          aoFechar={() => {
            void navegar(CAMINHOS_DA_MAXIMA.suporte);
          }}
          aoResponder={props.aoResponder}
        />
      )}
    </>
  );
}

export function TelaSuporte() {
  const { suporte } = useCasosDeUso();
  const leitura = useLeitura(suporte.lerChamados);
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Equipe Máxima" titulo="Suporte">
        Chamados do "Reportar problema", dos mais antigos abertos para os mais novos.
      </CabecalhoDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo os chamados…">
        {(chamados) => <FilaDoSuporte chamados={chamados} aoResponder={leitura.atualizar} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
