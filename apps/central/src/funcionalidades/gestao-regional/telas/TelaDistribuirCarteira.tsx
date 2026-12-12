import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { AvisoDoEnvio, ConteudoDaLeitura, Escolha } from '../../comum';
import { AvisoNadaGravado, useNadaGravado } from '../componentes/AvisoNadaGravado.tsx';
import {
  foiAlterada,
  iniciarLinhas,
  mudancasDaCarteira,
  mudancasDaTroca,
  nomeDoConsultor,
  type LinhaDistribuida,
  type MudancaDaCarteira,
} from '../componentes/distribuicao.ts';
import { ImpactoNaCarga } from '../componentes/ImpactoNaCarga.tsx';
import { ModalDaTroca } from '../componentes/ModalDaTroca.tsx';
import { TabelaDeDistribuicao, type EdicaoDaLinha } from '../componentes/TabelaDeDistribuicao.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import { useEnvioDaCarteira } from '../componentes/useEnvioDaCarteira.ts';
import type { DistribuicaoDeExemplo } from '../tiposDosCustos.ts';
import { useLeituraDaGestao } from '../componentes/useLeituraDaGestao.ts';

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
  readonly consultores: DistribuicaoDeExemplo['consultores'];
  readonly selecionados: number;
  readonly aoMover: (destino: string) => void;
}) {
  const [destino, setDestino] = useState(props.consultores[0]?.id ?? '');
  return (
    <div className="flex flex-wrap items-end gap-3 border border-border bg-card p-3">
      <Escolha
        rotulo="Mover selecionados para"
        valor={destino}
        opcoes={props.consultores.map(({ id, nome }) => ({ valor: id, rotulo: nome }))}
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
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <BarraDeMover consultores={props.consultores} selecionados={props.marcados.length} aoMover={props.aoMover} />
        <TabelaDeDistribuicao
          linhas={props.linhas}
          marcados={props.marcados}
          consultores={props.consultores}
          aoMarcar={props.aoMarcar}
          aoEditar={props.aoEditar}
        />
      </div>
      <ImpactoNaCarga consultores={props.consultores} linhas={props.linhas} />
    </div>
  );
}

function useGravacao(exemplo: DistribuicaoDeExemplo, aoGravar: () => void) {
  const aviso = useNadaGravado();
  const envio = useEnvioDaCarteira(aoGravar);
  const gravar = (mudancas: ReadonlyArray<MudancaDaCarteira>, resumo: string) => {
    if (exemplo.origem === 'exemplo') {
      aviso.registrar(resumo);
      return;
    }
    envio.enviar(mudancas);
  };
  return { aviso, situacao: envio.situacao, gravar };
}

function Conteudo(props: { readonly exemplo: DistribuicaoDeExemplo; readonly aoGravar: () => void }) {
  const { exemplo } = props;
  const [linhas, setLinhas] = useState(() => iniciarLinhas(exemplo.clientes));
  const [marcados, setMarcados] = useState<ReadonlyArray<string>>([]);
  const [troca, setTroca] = useState<'fechada' | 'aberta'>('fechada');
  const { aviso, situacao, gravar } = useGravacao(exemplo, props.aoGravar);
  const alteradas = linhas.filter(foiAlterada).length;
  return (
    <>
      <TopoDaTela
        sobretitulo={`Equipe › Distribuir carteira · ${exemplo.regiao}`}
        origem={exemplo.origem}
        titulo="Distribuir carteira"
        acao={
          <AcoesDaDistribuicao
            alteradas={alteradas}
            aoTrocar={() => {
              setTroca('aberta');
            }}
            aoSalvar={() => {
              gravar(mudancasDaCarteira(linhas, exemplo.hoje), `${String(alteradas)} mudanças de carteira`);
            }}
          />
        }
      />
      <AvisoNadaGravado acao={aviso.acao} />
      <AvisoDoEnvio situacao={situacao} />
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
          consultores={exemplo.consultores}
          linhas={linhas}
          hoje={exemplo.hoje}
          aoFechar={() => {
            setTroca('fechada');
          }}
          aoConfirmar={(periodo) => {
            setTroca('fechada');
            const nomes = `${nomeDoConsultor(exemplo.consultores, periodo.ausente)} para ${nomeDoConsultor(exemplo.consultores, periodo.quemCobre)}`;
            gravar(mudancasDaTroca(linhas, periodo), `Troca temporária de ${nomes}`);
          }}
        />
      ) : null}
    </>
  );
}

function versaoDaCarteira(exemplo: DistribuicaoDeExemplo) {
  return exemplo.clientes
    .map((cliente) => `${cliente.responsavel}/${cliente.secundario}/${String(cliente.trocaAte)}`)
    .join('|');
}

export function TelaDistribuirCarteira() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeituraDaGestao(exemplos.gestao.lerDistribuicao);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a distribuição…">
        {(exemplo) => <Conteudo key={versaoDaCarteira(exemplo)} exemplo={exemplo} aoGravar={leitura.atualizar} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
