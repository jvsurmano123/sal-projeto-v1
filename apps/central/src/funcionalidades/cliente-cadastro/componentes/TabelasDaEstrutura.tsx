import type { PastoDaTelaDeCadastro, RetiroDaTelaDeCadastro } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { TabelaDeLeitura, decimalPtBr } from '../../cliente/index.ts';

const SEM_DADO = <span className="text-muted-foreground">—</span>;

export function TabelaDeRetiros(props: {
  readonly retiros: readonly RetiroDaTelaDeCadastro[];
  readonly aoExcluir: (retiro: RetiroDaTelaDeCadastro) => void;
}) {
  return (
    <TabelaDeLeitura
      rotulo="Retiros"
      chaveDaLinha={(retiro) => retiro.id}
      vazio="Nenhum retiro cadastrado. Cadastre o primeiro para poder criar pastos."
      linhas={props.retiros}
      colunas={[
        { id: 'nome', titulo: 'Retiro', tipo: 'texto', celula: (retiro) => <strong>{retiro.nome}</strong> },
        { id: 'capataz', titulo: 'Capataz', tipo: 'texto', celula: (retiro) => retiro.capataz ?? SEM_DADO },
        { id: 'pastos', titulo: 'Pastos', tipo: 'numero', celula: (retiro) => retiro.pastos },
        { id: 'currais', titulo: 'Currais', tipo: 'numero', celula: (retiro) => retiro.currais },
        { id: 'cochos', titulo: 'Cochos', tipo: 'numero', celula: (retiro) => retiro.cochos },
        { id: 'pluviometros', titulo: 'Pluviômetros', tipo: 'numero', celula: (retiro) => retiro.pluviometros },
        {
          id: 'acoes',
          titulo: 'Ações',
          tipo: 'numero',
          celula: (retiro) => (
            <Botao
              variante="texto"
              aria-label={`Excluir ${retiro.nome}`}
              onClick={() => {
                props.aoExcluir(retiro);
              }}
            >
              Excluir
            </Botao>
          ),
        },
      ]}
    />
  );
}

export function TabelaDePastos(props: {
  readonly pastos: readonly PastoDaTelaDeCadastro[];
  readonly retiros: readonly RetiroDaTelaDeCadastro[];
}) {
  const nomeDoRetiro = (id: string) => props.retiros.find((retiro) => retiro.id === id)?.nome ?? '—';
  return (
    <TabelaDeLeitura
      rotulo="Pastos"
      chaveDaLinha={(pasto) => pasto.id}
      vazio="Nenhum pasto neste retiro."
      linhas={props.pastos}
      colunas={[
        { id: 'nome', titulo: 'Pasto', tipo: 'texto', celula: (pasto) => <strong>{pasto.nome}</strong> },
        { id: 'retiro', titulo: 'Retiro', tipo: 'texto', celula: (pasto) => nomeDoRetiro(pasto.retiroId) },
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
          titulo: 'Capacidade (UA)',
          tipo: 'numero',
          celula: (pasto) => pasto.capacidadeUa ?? SEM_DADO,
        },
        { id: 'capim', titulo: 'Capim', tipo: 'texto', celula: (pasto) => pasto.capim },
        { id: 'cochos', titulo: 'Cochos', tipo: 'numero', celula: (pasto) => pasto.cochos },
      ]}
    />
  );
}
