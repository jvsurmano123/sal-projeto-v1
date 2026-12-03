import { Botao } from '@central/ui';
import { FileUp } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { PreviaDaImportacao } from '../componentes/PreviaDaImportacao.tsx';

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

export function TelaImportarPastos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.importacao);
  const [etapa, setEtapa] = useState<Etapa>('escolher');
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-283"
      titulo="Importar pastos"
      descricao="Envie um arquivo KML, vincule retiros e salve os polígonos no mapa. Precisa de internet para salvar."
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
            <PreviaDaImportacao
              conteudo={conteudo}
              aoSeparar={simular}
              aoTrocar={() => {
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
