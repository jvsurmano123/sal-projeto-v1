import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Escolha, useLeitura } from '../../comum';
import { AvisoNadaGravado, useNadaGravado } from '../componentes/AvisoNadaGravado.tsx';
import { foiAlterada, iniciarLinhas, type LinhaDistribuida } from '../componentes/distribuicao.ts';
import { ImpactoNaCarga } from '../componentes/ImpactoNaCarga.tsx';
import { ModalDaTroca } from '../componentes/ModalDaTroca.tsx';
import { TabelaDeDistribuicao, type EdicaoDaLinha } from '../componentes/TabelaDeDistribuicao.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import type { DistribuicaoDeExemplo } from '../tiposDosCustos.ts';

export const prancheta = 'T-307' as const;

function textoDeMudancas(total: number): string {
  return total === 1 ? 'Salvar 1 mudança' : `Salvar ${String(total)} mudanças`;
}

function aplicar(linhas: ReadonlyArray<LinhaDistribuida>, edicao: EdicaoDaLinha): LinhaDistribuida[] {
  return linhas.map((linha) => (linha.id === edicao.id ? { ...linha, [edicao.campo]: edicao.valor } : linha));
}

function moverMarcados(
  linhas: ReadonlyArray<LinhaDistribuida>,
  marcados: ReadonlyArray<string>,
  responsavel: string,
): LinhaDistribuida[] {
  return linhas.map((linha) => (marcados.includes(linha.id) ? { ...linha, responsavel } : linha));
}

function BarraDeMover(props: {
  readonly nomes: ReadonlyArray<string>;
  readonly selecionados: number;
  readonly aoMover: (destino: string) => void;
}) {
  const [destino, setDestino] = useState(props.nomes[0] ?? '');
  return (
    <div className="flex flex-wrap items-end gap-3 border border-border bg-card p-3">
      <Escolha
        rotulo="Mover selecionados para"
        valor={destino}
        opcoes={props.nomes.map((nome) => ({ valor: nome, rotulo: nome }))}
        aoMudar={setDestino}
      />
      <Botao
        variante="secundario"
        disabled={props.selecionados === 0}
        onClick={() => {
          props.aoMover(destino);
        }}
      >
        Mover para…
      </Botao>
      <span className="ml-auto pb-2.5 text-sm text-muted-foreground">{props.selecionados} selecionados</span>
    </div>
  );
}

function alternar(atuais: ReadonlyArray<string>, id: string): string[] {
  return atuais.includes(id) ? atuais.filter((outro) => outro !== id) : [...atuais, id];
}

function AcoesDaDistribuicao(props: {
  readonly alteradas: number;
  readonly aoTrocar: () => void;
  readonly aoSalvar: () => void;
}) {
  return (
    <>
      <Botao variante="secundario" onClick={props.aoTrocar}>
        Troca temporária
      </Botao>
      <Botao disabled={props.alteradas === 0} onClick={props.aoSalvar}>
        {textoDeMudancas(props.alteradas)}
      </Botao>
    </>
  );
}

function QuadroDaDistribuicao(props: {
  readonly consultores: DistribuicaoDeExemplo['consultores'];
  readonly linhas: ReadonlyArray<LinhaDistribuida>;
  readonly marcados: ReadonlyArray<string>;
  readonly aoMover: (destino: string) => void;
  readonly aoMarcar: (id: string) => void;
  readonly aoEditar: (edicao: EdicaoDaLinha) => void;
}) {
  const nomes = props.consultores.map(({ nome }) => nome);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <BarraDeMover nomes={nomes} selecionados={props.marcados.length} aoMover={props.aoMover} />
        <TabelaDeDistribuicao
          linhas={props.linhas}
          marcados={props.marcados}
          nomes={nomes}
          aoMarcar={props.aoMarcar}
          aoEditar={props.aoEditar}
        />
      </div>
      <ImpactoNaCarga consultores={props.consultores} linhas={props.linhas} />
    </div>
  );
}

function Conteudo({ exemplo }: { readonly exemplo: DistribuicaoDeExemplo }) {
  const [linhas, setLinhas] = useState(() => iniciarLinhas(exemplo.clientes));
  const [marcados, setMarcados] = useState<ReadonlyArray<string>>([]);
  const [troca, setTroca] = useState<'fechada' | 'aberta'>('fechada');
  const aviso = useNadaGravado();
  const alteradas = linhas.filter(foiAlterada).length;
  return (
    <>
      <TopoDaTela
        sobretitulo="Equipe › Distribuir carteira · Centro-Oeste"
        titulo="Distribuir carteira"
        acao={
          <AcoesDaDistribuicao
            alteradas={alteradas}
            aoTrocar={() => {
              setTroca('aberta');
            }}
            aoSalvar={() => {
              aviso.registrar(`${String(alteradas)} mudanças de carteira`);
            }}
          />
        }
      />
      <AvisoNadaGravado acao={aviso.acao} />
      <QuadroDaDistribuicao
        consultores={exemplo.consultores}
        linhas={linhas}
        marcados={marcados}
        aoMover={(destino) => {
          setLinhas((atuais) => moverMarcados(atuais, marcados, destino));
        }}
        aoMarcar={(id) => {
          setMarcados((atuais) => alternar(atuais, id));
        }}
        aoEditar={(edicao) => {
          setLinhas((atuais) => aplicar(atuais, edicao));
        }}
      />
      {troca === 'aberta' ? (
        <ModalDaTroca
          troca={exemplo.troca}
          consultores={exemplo.consultores}
          aoFechar={() => {
            setTroca('fechada');
          }}
          aoConfirmar={(quemCobre) => {
            setTroca('fechada');
            aviso.registrar(`Troca temporária de ${exemplo.troca.ausente} para ${quemCobre}`);
          }}
        />
      ) : null}
    </>
  );
}

export function TelaDistribuirCarteira() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.gestao.lerDistribuicao);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a distribuição…">
        {(exemplo) => <Conteudo exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
