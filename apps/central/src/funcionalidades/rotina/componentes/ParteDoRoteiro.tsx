import {
  montarRelatorio,
  roteiroRespondido,
  type PerguntaRespondida,
  type RoteiroRespondido,
  type Visita,
} from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, Vazio } from '../../comum';
import { useRespostasDoRoteiro, type RespostasDoRoteiro } from '../dados/useRespostasDoRoteiro.ts';
import type { VisitaAberta, VisitaComRelatorio } from '../dados/useVisitaAberta.ts';
import { SEM_ROTEIRO_PUBLICADO } from '../textos.ts';
import { FormularioDaAcao } from './FormularioDaAcao.tsx';
import { ItemAberto, ItemFechado, type Foco } from './ItemDoRoteiroPublicado.tsx';
import { Saida, type EnviarNaVisita } from './PassosDaVisita.tsx';
import { LinhaDoQueVimos } from './relatorio/LinhaDoQueVimos.tsx';
import { RespostaMaisNova } from './RespostaMaisNova.tsx';
import { RespostasQueSobraram } from './RespostasQueSobraram.tsx';
import { RoteiroDaVisita } from './RoteiroDaVisita.tsx';

type Props = {
  readonly aberta: VisitaComRelatorio;
  readonly aoEnviar: EnviarNaVisita;
  readonly reler: () => Promise<VisitaAberta>;
};

function AvisoSemRoteiro() {
  return (
    <p role="status" className="max-w-[560px] border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm">
      {SEM_ROTEIRO_PUBLICADO}
    </p>
  );
}

type Aberto = { readonly itemId: string | undefined; readonly foco: Foco };

function primeiroSemResposta(perguntas: ReadonlyArray<PerguntaRespondida>): Aberto {
  return { itemId: perguntas.find(({ resposta }) => resposta === null)?.itemId, foco: 'onde_estava' };
}

function PerguntasDoRoteiro(props: {
  readonly aberta: VisitaComRelatorio;
  readonly perguntas: ReadonlyArray<PerguntaRespondida>;
  readonly respostas: RespostasDoRoteiro;
  readonly aoGerarAcao: (titulo: string) => void;
}) {
  const { perguntas, respostas, aoGerarAcao } = props;
  const { pastos } = props.aberta.lido.fontes;
  const [aberto, setAberto] = useState<Aberto>(() => primeiroSemResposta(perguntas));
  return (
    <ul className="flex flex-col gap-3">
      {perguntas.map((pergunta, posicao) => {
        const edicao = respostas.edicaoDe(pergunta);
        const superada = respostas.superadaDe(pergunta);
        return (
          <li key={pergunta.itemId} className="flex flex-col gap-2">
            {perguntas[posicao - 1]?.secao === pergunta.secao ? null : (
              <h3 className="pt-2 text-sm font-semibold text-muted-foreground">{pergunta.secao}</h3>
            )}
            {superada === null ? null : (
              <RespostaMaisNova
                pergunta={pergunta}
                pastos={pastos}
                superada={superada}
                aoFicarComANova={() => {
                  respostas.ficarComANova(pergunta.itemId);
                }}
                aoFicarComAMinha={() => {
                  respostas.ficarComAMinha(pergunta, superada.minha);
                }}
              />
            )}
            {superada !== null ? null : aberto.itemId === pergunta.itemId ? (
              <ItemAberto
                pergunta={pergunta}
                foco={aberto.foco}
                edicao={edicao}
                pastos={pastos}
                aoGerarAcao={aoGerarAcao}
                aoMudar={(mudanca) => {
                  respostas.mudar(pergunta, mudanca);
                }}
              />
            ) : (
              <ItemFechado
                pergunta={pergunta}
                edicao={edicao}
                mudado={respostas.situacaoDe(pergunta) === 'mudada' ? 'sim' : 'nao'}
                aoAbrir={() => {
                  setAberto({ itemId: pergunta.itemId, foco: 'no_titulo' });
                }}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function SalvarRoteiro({ respostas }: { readonly respostas: RespostasDoRoteiro }) {
  const { situacao, mudadas, completas, aviso } = respostas;
  const incompletas = mudadas - completas;
  return (
    <div className="flex flex-col gap-2">
      <Botao
        className="h-12 w-full justify-center text-base"
        disabled={completas === 0}
        carregando={situacao.tipo === 'enviando'}
        onClick={respostas.salvar}
      >
        Salvar roteiro
      </Botao>
      {mudadas > 0 ? <p className="text-sm">Há respostas que ainda não foram salvas.</p> : null}
      {incompletas > 0 ? (
        <p className="text-sm">Para salvar um item, confira a medida e escolha Ok, Atenção ou Problema.</p>
      ) : null}
      <AvisoDoEnvio situacao={situacao} />
      {situacao.tipo === 'gravado' && aviso === 'trocada' ? (
        <p role="status" className="text-sm">
          Resposta trocada. Vale a última.
        </p>
      ) : null}
    </div>
  );
}

function RoteiroEmAndamento({
  aberta,
  aoEnviar,
  reler,
  respondido,
}: Props & { readonly respondido: RoteiroRespondido }) {
  const { visita } = aberta;
  const { perguntas } = respondido;
  const respostas = useRespostasDoRoteiro({ visitaId: visita.id, usuarioId: aberta.usuario.id }, perguntas, reler);
  const [titulo, setTitulo] = useState<string | null>(null);
  const fechar = () => {
    setTitulo(null);
  };
  const feitas = perguntas.filter(({ resposta }) => (resposta?.situacao ?? null) !== null).length;
  const legado = perguntas.length === 0 && visita.roteiro.length > 0;
  return (
    <>
      {perguntas.length === 0 ? <AvisoSemRoteiro /> : null}
      {legado ? (
        <RoteiroDaVisita key={visita.versao} visita={visita} aoEnviar={aoEnviar} aoGerarAcao={setTitulo} />
      ) : null}
      {perguntas.length === 0 ? null : (
        <section className="flex w-full max-w-[560px] flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-titulo-2 font-semibold">Roteiro</h2>
            <p className="text-base font-semibold tabular-nums">{`${String(feitas)} de ${String(perguntas.length)}`}</p>
          </div>
          <PerguntasDoRoteiro aberta={aberta} perguntas={perguntas} respostas={respostas} aoGerarAcao={setTitulo} />
          <SalvarRoteiro respostas={respostas} />
        </section>
      )}
      {perguntas.length === 0 ? null : <RespostasForaDoRoteiro aberta={aberta} />}
      <Saida
        visita={visita}
        aoEnviar={aoEnviar}
        perguntas={legado ? undefined : { feitas, total: perguntas.length }}
        espera={respostas.mudadas + respostas.superadas > 0 ? 'Salve o roteiro antes de sair' : undefined}
      />
      {titulo === null ? null : (
        <FormularioDaAcao
          origem={{ origem: 'visita', origemId: visita.id, titulo, fazendaId: visita.fazendaId }}
          aoFechar={fechar}
          aoGravar={() => {
            fechar();
            void reler();
          }}
        />
      )}
    </>
  );
}

function RespostasForaDoRoteiro({ aberta }: Pick<Props, 'aberta'>) {
  const { gestao } = useCasosDeUso();
  const { fontes } = aberta.lido;
  const { foraDoRoteiro } = roteiroRespondido(fontes.visita.roteiro, fontes.roteiro);
  const visita = { ...fontes.visita, roteiro: foraDoRoteiro };
  const itens = montarRelatorio({ ...fontes, visita, roteiro: null, hoje: gestao.hoje() }).vimos;
  if (itens.length === 0) return null;
  return (
    <section className="flex w-full max-w-[560px] flex-col gap-2">
      <h3 className="text-sm font-semibold">Respondido em outro roteiro</h3>
      <ul>
        {itens.map((item) => (
          <LinhaDoQueVimos key={item.chave} item={item} />
        ))}
      </ul>
    </section>
  );
}

function RoteiroFeito({ aberta }: Pick<Props, 'aberta'>) {
  const { gestao } = useCasosDeUso();
  const itens = montarRelatorio({ ...aberta.lido.fontes, hoje: gestao.hoje() }).vimos;
  if (itens.length === 0) return <Vazio titulo="Nenhum item respondido">O roteiro desta visita ficou em branco.</Vazio>;
  return (
    <ul className="w-full max-w-[720px] border border-border bg-card px-4">
      {itens.map((item) => (
        <LinhaDoQueVimos key={item.chave} item={item} />
      ))}
    </ul>
  );
}

const TEXTO_SEM_ROTEIRO = {
  agendada: 'Faça o check-in em Preparar para responder.',
  cancelada: 'A visita foi cancelada.',
} satisfies Partial<Record<Visita['situacao'], string>>;

export function ParteDoRoteiro(props: Props) {
  const { visita, lido } = props.aberta;
  switch (visita.situacao) {
    case 'agendada':
    case 'cancelada':
      return (
        <>
          {lido.fontes.roteiro === null ? <AvisoSemRoteiro /> : null}
          <Vazio titulo="O roteiro ainda não começou">{TEXTO_SEM_ROTEIRO[visita.situacao]}</Vazio>
        </>
      );
    case 'concluida':
      return (
        <>
          <RespostasQueSobraram aberta={props.aberta} />
          <RoteiroFeito aberta={props.aberta} />
        </>
      );
    case 'em_andamento':
      return <RoteiroEmAndamento {...props} respondido={roteiroRespondido(visita.roteiro, lido.fontes.roteiro)} />;
  }
}
