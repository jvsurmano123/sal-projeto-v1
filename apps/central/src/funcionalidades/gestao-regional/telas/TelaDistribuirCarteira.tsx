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
    <div className="flex flex-wrap items-end gap-3">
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
      <span className="pb-2.5 text-sm text-muted-foreground">{props.selecionados} selecionados</span>
    </div>
  );
}

function alternar(atuais: ReadonlyArray<string>, id: string): string[] {
  return atuais.includes(id) ? atuais.filter((outro) => outro !== id) : [...atuais, id];
}

function Conteudo({ exemplo }: { readonly exemplo: DistribuicaoDeExemplo }) {
  const [linhas, setLinhas] = useState(() => iniciarLinhas(exemplo.clientes));
  const [marcados, setMarcados] = useState<ReadonlyArray<string>>([]);
  const [troca, setTroca] = useState<'fechada' | 'aberta'>('fechada');
  const aviso = useNadaGravado();
  const nomes = exemplo.consultores.map(({ nome }) => nome);
  const alteradas = linhas.filter(foiAlterada).length;
  return (
    <>
      <TopoDaTela
        sobretitulo="Equipe › Distribuir carteira · Centro-Oeste"
        titulo="Distribuir carteira"
        acao={
          <>
            <Botao
              variante="secundario"
              onClick={() => {
                setTroca('aberta');
              }}
            >
              Troca temporária
            </Botao>
            <Botao
              disabled={alteradas === 0}
              onClick={() => {
                aviso.registrar(`${String(alteradas)} mudanças de carteira`);
              }}
            >
              {textoDeMudancas(alteradas)}
            </Botao>
          </>
        }
      />
      <AvisoNadaGravado acao={aviso.acao} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <BarraDeMover
            nomes={nomes}
            selecionados={marcados.length}
            aoMover={(destino) => {
              setLinhas((atuais) => moverMarcados(atuais, marcados, destino));
            }}
          />
          <TabelaDeDistribuicao
            linhas={linhas}
            marcados={marcados}
            nomes={nomes}
            aoMarcar={(id) => {
              setMarcados((atuais) => alternar(atuais, id));
            }}
            aoEditar={(edicao) => {
              setLinhas((atuais) => aplicar(atuais, edicao));
            }}
          />
        </div>
        <ImpactoNaCarga consultores={exemplo.consultores} linhas={linhas} />
      </div>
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
