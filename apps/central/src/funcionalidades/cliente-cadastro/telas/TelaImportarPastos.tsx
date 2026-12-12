import type { DadosDaEstruturaDaTelaDeCadastro } from '@central/aplicacao';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { Cartao, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { ImportadorDePastos } from '../componentes/ImportadorDePastos.tsx';

export const prancheta = 'T-283' as const;

function SemRetiro(props: { readonly endereco: string }) {
  return (
    <Cartao titulo="Antes de importar">
      <p className="text-sm leading-5 text-foreground">Cadastre ao menos um retiro antes de importar pastos por KML.</p>
      <Link to={props.endereco} className="text-sm font-medium text-primary hover:underline">
        Cadastrar retiros
      </Link>
    </Cartao>
  );
}

export function TelaImportarPastos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.estrutura);
  return (
    <PaginaDaAba
      sobretitulo="T-283"
      titulo="Importar pastos"
      descricao="Envie um arquivo KML ou KMZ, vincule retiros e salve os polígonos no mapa. Precisa de internet para salvar."
      leitura={leitura}
    >
      {(estrutura) => (
        <CorpoDaImportacao estrutura={estrutura} fazendaId={leitura.fazendaId} aoGravar={leitura.tentarDeNovo} />
      )}
    </PaginaDaAba>
  );
}

function CorpoDaImportacao(props: {
  readonly estrutura: DadosDaEstruturaDaTelaDeCadastro;
  readonly fazendaId: string;
  readonly aoGravar: () => void;
}) {
  if (props.estrutura.retiros.length === 0) {
    return <SemRetiro endereco={enderecoDaFazenda(props.fazendaId, 'estrutura')} />;
  }
  return <ImportadorDePastos estrutura={props.estrutura} fazendaId={props.fazendaId} aoGravar={props.aoGravar} />;
}
