import type { DadosDaImportacaoDaTelaDeCadastro } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { FileUp } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, Seletor, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { LinhaDoPoligono } from '../componentes/LinhaDoPoligono.tsx';
import { MapaDaPrevia } from '../componentes/MapaDaPrevia.tsx';
import { useRascunhoDaImportacao } from '../componentes/useRascunhoDaImportacao.ts';

export const prancheta = 'T-283' as const;

type Etapa = 'escolher' | 'previa' | 'concluida';

function Escolher(props: { readonly aoEscolher: () => void }) {
  return (
    <Cartao titulo="1 · Escolha o arquivo">
      <p className="text-sm leading-5 text-foreground">
        Aceita KML, KMZ e GeoJSON exportados do Google Earth ou de outro programa de mapas. Nada é gravado antes da sua
        confirmação.
      </p>
      <div>
        <Botao onClick={props.aoEscolher}>
          <FileUp aria-hidden="true" className="size-4" />
          Escolher arquivo
        </Botao>
      </div>
    </Cartao>
  );
}

function Previa(props: {
  readonly conteudo: DadosDaImportacaoDaTelaDeCadastro;
  readonly aoCancelar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const { conteudo } = props;
  const rascunho = useRascunhoDaImportacao(conteudo);
  const nomeDoPadrao = conteudo.retiros.find((retiro) => retiro.id === rascunho.retiroPadraoId)?.nome ?? '—';
  const motivo =
    rascunho.incluidos.length === 0
      ? 'Selecione ao menos um polígono'
      : rascunho.semNome.length > 0
        ? 'Dê nome a todos os pastos'
        : undefined;
  return (
    <>
      <Cartao titulo="2 · Confira a prévia">
        <p className="text-sm leading-5 text-foreground">
          <strong>{conteudo.arquivo}</strong> · {conteudo.tamanhoKb} KB · {conteudo.poligonos.length} polígonos
          detectados
          {conteudo.poligonosOcultos > 0 ? ` (+ ${String(conteudo.poligonosOcultos)} ocultos na prévia)` : ''}
        </p>
        <Seletor
          rotulo="Retiro padrão (para polígonos sem retiro)"
          valor={rascunho.retiroPadraoId}
          opcoes={conteudo.retiros.map((retiro) => ({ valor: retiro.id, rotulo: retiro.nome }))}
          aoMudar={rascunho.setRetiroPadraoId}
        />
        <MapaDaPrevia poligonos={conteudo.poligonos} incluidos={rascunho.incluidos.map((poligono) => poligono.id)} />
      </Cartao>
      <ul aria-label="Polígonos detectados" className="border border-border bg-card">
        {conteudo.poligonos.map((poligono) => {
          const edicao = rascunho.itens[poligono.id];
          if (edicao === undefined) return null;
          return (
            <LinhaDoPoligono
              key={poligono.id}
              poligono={poligono}
              edicao={edicao}
              retiros={conteudo.retiros}
              nomeDoPadrao={nomeDoPadrao}
              aoMudar={(mudanca) => {
                rascunho.atualizar(poligono.id, mudanca);
              }}
            />
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Botao variante="secundario" onClick={props.aoCancelar}>
          Escolher outro arquivo
        </Botao>
        <Botao disabled={motivo !== undefined} onClick={props.aoConfirmar}>
          {motivo ?? `Importar ${String(rascunho.incluidos.length)} pastos`}
        </Botao>
      </div>
    </>
  );
}

export function TelaImportarPastos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.importacao);
  const [etapa, setEtapa] = useState<Etapa>('escolher');
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-283"
      titulo="Importar pastos"
      descricao="Traga os polígonos dos pastos de um arquivo de mapa, confira e confirme."
      leitura={leitura}
    >
      {(conteudo) => (
        <>
          {etapa === 'escolher' ? (
            <Escolher
              aoEscolher={() => {
                setEtapa('previa');
              }}
            />
          ) : null}
          {etapa === 'previa' ? (
            <Previa
              conteudo={conteudo}
              aoCancelar={() => {
                setEtapa('escolher');
              }}
              aoConfirmar={() => {
                setEtapa('concluida');
                simular();
              }}
            />
          ) : null}
          {etapa === 'concluida' ? (
            <Cartao titulo="3 · Importação concluída">
              <p className="text-sm leading-5 text-foreground">
                Quando a importação for real, os pastos escolhidos entram no cadastro e aparecem em Estrutura e no Mapa.
              </p>
              <div>
                <Botao
                  variante="secundario"
                  onClick={() => {
                    setEtapa('escolher');
                  }}
                >
                  Importar outro arquivo
                </Botao>
              </div>
            </Cartao>
          ) : null}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
