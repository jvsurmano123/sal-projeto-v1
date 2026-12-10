import type { AcaoDaVisita, ItemDoRoteiroDeVisita, RespostaDoRoteiro } from '@central/dominio';
import { BotaoDeCampo, cn } from '@central/ui';
import { useState } from 'react';
import { FotoDoLancamento } from '../../componentes/FotoDoLancamento.tsx';
import { useFotoDoLancamento } from '../../componentes/useFotoDoLancamento.ts';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { AvisoDeErro } from '../rotina/compartilhado/AvisoDeErro.tsx';
import { EscolhaEmBotoes } from '../rotina/compartilhado/EscolhaEmBotoes.tsx';
import { useLancar } from '../rotina/compartilhado/useLancar.ts';
import { AvisoDeEspaco } from './AvisoDeEspaco.tsx';
import { GerarAcao } from './GerarAcao.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { diaCurto } from '../../componentes/formatos.ts';

const RESPOSTAS: ReadonlyArray<{ readonly valor: RespostaDoRoteiro; readonly rotulo: string }> = [
  { valor: 'ok', rotulo: 'Ok' },
  { valor: 'atencao', rotulo: 'Atenção' },
  { valor: 'problema', rotulo: 'Problema' },
];

const SELO: Readonly<Record<RespostaDoRoteiro, string>> = {
  ok: 'bg-status-ok-soft text-status-ok',
  atencao: 'bg-status-warning-soft text-status-warning',
  problema: 'bg-status-danger-soft text-status-danger',
};

const PALAVRA: Readonly<Record<RespostaDoRoteiro, string>> = { ok: 'Ok', atencao: 'Atenção', problema: 'Problema' };

type Props = {
  readonly visitaId: string;
  readonly item: ItemDoRoteiroDeVisita;
  readonly resposta: RespostaDoRoteiro | undefined;
  readonly aberto: boolean;
  readonly acoes: ReadonlyArray<AcaoDaVisita>;
  readonly aoAbrir: () => void;
  readonly aoSalvar: () => void;
};

function SeloDaResposta({ resposta }: { readonly resposta: RespostaDoRoteiro | undefined }) {
  if (resposta === undefined) return <span className="text-base text-muted-foreground">a fazer</span>;
  return (
    <span className={cn('rounded-[3px] px-2.5 py-1 text-sm font-semibold', SELO[resposta])}>{PALAVRA[resposta]}</span>
  );
}

function FormularioDoItem({ visitaId, item, resposta, aoSalvar }: Omit<Props, 'aberto' | 'aoAbrir' | 'acoes'>) {
  const { agora } = useCasosDoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const foto = useFotoDoLancamento();
  const [situacao, setSituacao] = useState<RespostaDoRoteiro | ''>(resposta ?? '');
  const faltaFoto = item.fotoObrigatoria === 'sim' && situacao !== 'ok' && foto.foto === null;

  async function salvar() {
    if (situacao === '') return;
    const id = await enviar({
      tipo: 'roteiro_item',
      payload: { visitaId, itemId: item.id, situacao, fotoRef: null, em: new Date(agora()).toISOString() },
    });
    if (id === null) return;
    await foto.anexarAoEvento(id);
    aoSalvar();
  }

  return (
    <div className="flex flex-col gap-3 pt-3">
      <EscolhaEmBotoes
        rotulo="Como está?"
        segmentada
        opcoes={RESPOSTAS}
        valor={situacao}
        aoEscolher={(valor) => {
          reiniciar();
          setSituacao(valor);
        }}
      />
      {situacao === '' || situacao === 'ok' ? null : (
        <>
          <AvisoDeEspaco />
          <FotoDoLancamento rotulo="Foto" foto={foto.foto} aoTrocar={foto.escolher} />
        </>
      )}
      <BotaoDeCampo
        onClick={() => {
          void salvar();
        }}
        {...(situacao === '' ? { oQueFalta: 'Escolha Ok, Atenção ou Problema' } : {})}
        {...(situacao !== '' && faltaFoto ? { oQueFalta: 'Este item pede foto' } : {})}
        {...(estado.tipo === 'salvando' ? { carregando: true } : {})}
      >
        Salvar item
      </BotaoDeCampo>
      <AvisoDeErro estado={estado} />
    </div>
  );
}

function AcoesDoItem({ visitaId, item, acoes }: Pick<Props, 'visitaId' | 'item' | 'acoes'>) {
  const { campo } = useFazendaNoCampo();
  const [gerando, setGerando] = useState<'sim' | 'nao'>('nao');
  const nome = (id: string) => campo.foto.consultor?.pessoas.find(({ usuarioId }) => usuarioId === id)?.nome ?? '';
  return (
    <div className="flex flex-col gap-3 pt-3">
      {acoes.map((acao) => (
        <div key={acao.acaoId} className="flex flex-col gap-1 border border-status-ok bg-status-ok-soft p-3">
          <p className="flex items-center justify-between text-base font-semibold text-status-ok">
            Ação criada
            <span className="rounded-[3px] bg-secondary px-2 py-0.5 text-sm text-foreground">Na fila</span>
          </p>
          <p className="text-base leading-6">{acao.titulo}</p>
          <p className="text-base leading-6">{`${nome(acao.responsavelId)} · até ${diaCurto(acao.prazo)}`}</p>
        </div>
      ))}
      {gerando === 'sim' ? (
        <GerarAcao
          visitaId={visitaId}
          item={item}
          aoGerar={() => {
            setGerando('nao');
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setGerando('sim');
          }}
          className="flex h-12 items-center justify-center border-2 border-foreground bg-card text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary"
        >
          Gerar ação
        </button>
      )}
    </div>
  );
}

export function ItemDoRoteiro(props: Props) {
  const { item, resposta, aberto, aoAbrir } = props;
  return (
    <li className={cn('flex flex-col bg-card p-4', aberto ? 'border-2 border-foreground' : 'border border-border')}>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={aoAbrir}
        className="flex min-h-12 items-center justify-between gap-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <span className="text-base leading-6 font-semibold">{item.pergunta}</span>
        <SeloDaResposta resposta={resposta} />
      </button>
      {aberto ? <FormularioDoItem {...props} /> : null}
      {aberto ? <AcoesDoItem visitaId={props.visitaId} item={item} acoes={props.acoes} /> : null}
    </li>
  );
}
