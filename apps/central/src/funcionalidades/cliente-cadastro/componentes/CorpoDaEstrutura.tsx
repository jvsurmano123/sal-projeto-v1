import type {
  DadosDaEstruturaDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
} from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { ArvoreDaFazenda } from './ArvoreDaFazenda.tsx';
import { TabelaDePastos } from './TabelasDaEstrutura.tsx';

export type AcoesDaTelaDaEstrutura = {
  readonly aoNovoRetiro: () => void;
  readonly aoEditarRetiro: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoExcluirRetiro: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAbrirCurrais: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAbrirCochos: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAbrirPluviometros: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAbrirSistemas: () => void;
  readonly aoNovoPasto: () => void;
  readonly aoEditarPasto: (pasto: PastoDaTelaDeCadastro) => void;
  readonly aoInativarPasto: (pasto: PastoDaTelaDeCadastro) => void;
};

function AcoesDoPastoDaTela(props: { readonly fazendaId: string; readonly aoNovoPasto: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        to={enderecoDaFazenda(props.fazendaId, 'importar-pastos')}
        className="inline-flex h-11 items-center border border-input bg-card px-4 text-sm font-medium text-foreground hover:border-foreground hover:bg-secondary lg:h-10"
      >
        Importar KML
      </Link>
      <Botao onClick={props.aoNovoPasto}>+ Novo pasto</Botao>
    </div>
  );
}

export function CorpoDaEstrutura(props: {
  readonly fazendaId: string;
  readonly conteudo: DadosDaEstruturaDaTelaDeCadastro;
  readonly retiroId: string | undefined;
  readonly aoEscolher: (id: string) => void;
  readonly acoes: AcoesDaTelaDaEstrutura;
}) {
  const { conteudo, acoes } = props;
  const retiro = conteudo.retiros.find((item) => item.id === props.retiroId) ?? conteudo.retiros[0];
  const pastos = conteudo.pastos.filter((pasto) => pasto.retiroId === retiro?.id);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <ArvoreDaFazenda
        fazenda={conteudo.fazenda}
        retiros={conteudo.retiros}
        selecionadoId={retiro?.id}
        sistemasDeTerminacao={conteudo.sistemasDeTerminacao.length}
        racas={conteudo.racas}
        enderecoDasRacas={enderecoDaFazenda(props.fazendaId, 'configuracoes')}
        aoNovoRetiro={acoes.aoNovoRetiro}
        aoEscolher={props.aoEscolher}
        aoEditar={acoes.aoEditarRetiro}
        aoExcluir={acoes.aoExcluirRetiro}
        aoAbrirCurrais={acoes.aoAbrirCurrais}
        aoAbrirCochos={acoes.aoAbrirCochos}
        aoAbrirPluviometros={acoes.aoAbrirPluviometros}
        aoAbrirSistemas={acoes.aoAbrirSistemas}
      />
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl leading-[30px] font-semibold text-foreground">
            {retiro === undefined ? 'Pastos' : `${retiro.nome} · pastos`}
          </h3>
          <AcoesDoPastoDaTela fazendaId={props.fazendaId} aoNovoPasto={acoes.aoNovoPasto} />
        </div>
        <TabelaDePastos pastos={pastos} aoEditar={acoes.aoEditarPasto} aoInativar={acoes.aoInativarPasto} />
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          “≈” = área calculada do desenho no mapa; a oficial (matrícula/CAR) é digitada no pasto (D-204). Excluir
          retiro: “O retiro {retiro?.nome ?? ''} será excluído junto com os pastos e cochos dele.” Retiro com
          lançamentos só pode ser desativado.
        </p>
      </div>
    </div>
  );
}
