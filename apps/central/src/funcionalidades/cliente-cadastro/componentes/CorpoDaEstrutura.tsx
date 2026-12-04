import type {
  DadosDaEstruturaDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
} from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { ArvoreDaFazenda } from './ArvoreDaFazenda.tsx';
import { TabelaDePastos } from './TabelasDaEstrutura.tsx';

export function CorpoDaEstrutura(props: {
  readonly fazendaId: string;
  readonly conteudo: DadosDaEstruturaDaTelaDeCadastro;
  readonly aoNovoRetiro: () => void;
  readonly aoNovoPasto: () => void;
  readonly aoExcluir: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAgir: () => void;
  readonly aoInativarPasto: (pasto: PastoDaTelaDeCadastro) => void;
}) {
  const { conteudo } = props;
  const [escolhido, setEscolhido] = useState<string>();
  const retiro = conteudo.retiros.find((item) => item.id === escolhido) ?? conteudo.retiros[0];
  const pastos = conteudo.pastos.filter((pasto) => pasto.retiroId === retiro?.id);
  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <ArvoreDaFazenda
          fazenda={conteudo.fazenda}
          retiros={conteudo.retiros}
          selecionadoId={retiro?.id}
          sistemasDeTerminacao={conteudo.sistemasDeTerminacao}
          racas={conteudo.racas}
          enderecoDoPlano={enderecoDaFazenda(props.fazendaId, 'plano-tatico')}
          enderecoDasRacas={enderecoDaFazenda(props.fazendaId, 'configuracoes')}
          aoNovoRetiro={props.aoNovoRetiro}
          aoEscolher={setEscolhido}
          aoExcluir={props.aoExcluir}
        />
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl leading-[30px] font-semibold text-foreground">
              {retiro === undefined ? 'Pastos' : `${retiro.nome} · pastos`}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={enderecoDaFazenda(props.fazendaId, 'importar-pastos')}
                className="inline-flex h-11 items-center border border-input bg-card px-4 text-sm font-medium text-foreground hover:border-foreground hover:bg-secondary lg:h-10"
              >
                Importar KML
              </Link>
              <Botao onClick={props.aoNovoPasto}>+ Novo pasto</Botao>
            </div>
          </div>
          <TabelaDePastos pastos={pastos} aoAgir={props.aoAgir} aoInativar={props.aoInativarPasto} />
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            “≈” = área calculada do desenho no mapa; a oficial (matrícula/CAR) é digitada no pasto. Retiro com
            lançamentos só pode ser desativado.
          </p>
        </div>
      </div>
    </>
  );
}
