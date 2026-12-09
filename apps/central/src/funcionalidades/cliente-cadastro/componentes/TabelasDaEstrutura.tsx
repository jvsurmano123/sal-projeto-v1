import type { PastoDaTelaDeCadastro } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { TabelaDeLeitura, decimalPtBr } from '../../cliente/index.ts';

function AcoesDoPasto(props: {
  readonly pasto: PastoDaTelaDeCadastro;
  readonly aoEditar: (pasto: PastoDaTelaDeCadastro) => void;
  readonly aoInativar: (pasto: PastoDaTelaDeCadastro) => void;
}) {
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      <Botao
        variante="texto"
        className="h-6"
        aria-label={`Editar ${props.pasto.nome}`}
        onClick={() => {
          props.aoEditar(props.pasto);
        }}
      >
        Editar
      </Botao>
      <span aria-hidden="true" className="text-muted-foreground">
        ·
      </span>
      <Botao
        variante="texto"
        className="h-6"
        aria-label={`Inativar ${props.pasto.nome}`}
        onClick={() => {
          props.aoInativar(props.pasto);
        }}
      >
        ⋯
      </Botao>
    </span>
  );
}

export function TabelaDePastos(props: {
  readonly pastos: readonly PastoDaTelaDeCadastro[];
  readonly aoEditar: (pasto: PastoDaTelaDeCadastro) => void;
  readonly aoInativar: (pasto: PastoDaTelaDeCadastro) => void;
}) {
  return (
    <TabelaDeLeitura
      rotulo="Pastos"
      chaveDaLinha={(pasto) => pasto.id}
      vazio="Nenhum pasto neste retiro."
      linhas={props.pastos}
      colunas={[
        { id: 'nome', titulo: 'Pasto', tipo: 'texto', celula: (pasto) => pasto.nome },
        {
          id: 'area',
          titulo: 'Área (ha)',
          tipo: 'numero',
          celula: (pasto) => (
            <span title={pasto.areaEstimada === 'sim' ? 'Área estimada' : undefined}>
              {pasto.areaEstimada === 'sim' ? '≈ ' : ''}
              {decimalPtBr(pasto.areaHa, 1)}
            </span>
          ),
        },
        {
          id: 'capacidade',
          titulo: 'Capacidade',
          tipo: 'numero',
          celula: (pasto) =>
            pasto.capacidadeUa === null ? (
              <span className="text-muted-foreground">opcional</span>
            ) : (
              `${String(pasto.capacidadeUa)} UA`
            ),
        },
        { id: 'capim', titulo: 'Capim', tipo: 'texto', celula: (pasto) => pasto.capim },
        { id: 'cochos', titulo: 'Cochos', tipo: 'numero', celula: (pasto) => pasto.cochos },
        {
          id: 'acoes',
          titulo: 'Ações',
          tipo: 'numero',
          celula: (pasto) => <AcoesDoPasto pasto={pasto} aoEditar={props.aoEditar} aoInativar={props.aoInativar} />,
        },
      ]}
    />
  );
}
