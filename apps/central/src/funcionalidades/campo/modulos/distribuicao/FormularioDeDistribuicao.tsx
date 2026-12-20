import { cochoJaLancadoNoDia, type CochoJaLancado, type ParadaDaRota } from '@central/dominio';
import { RodapeDoFormulario } from '@central/ui';
import { Check } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CabecalhoDaInstrucao } from './apoio/CabecalhoDaInstrucao.tsx';
import { CamposDoCocho } from './apoio/CamposDoCocho.tsx';
import { CAMPO_DE_SACOS, ContadorDeSacos } from './apoio/ContadorDeSacos.tsx';
import { ErroDoLancamento } from './apoio/ErroDoLancamento.tsx';
import { EscolhaDoCochoJaLancado } from './apoio/EscolhaDoCochoJaLancado.tsx';
import { fatoDaDistribuicao, type ValoresDoCocho } from './apoio/fatoDaDistribuicao.ts';
import { lerLocal } from './apoio/lerLocal.ts';
import { diferencaDeSacos, sacosPorExtenso } from './apoio/numeros.ts';
import { FALTA_A_ESCOLHA, type EscolhaNoCocho } from './apoio/textosDoCochoJaLancado.ts';
import { useSalvarLancamento } from './apoio/useSalvarLancamento.ts';

type SituacaoDoSalvamento = ReturnType<typeof useSalvarLancamento>['situacao'];

type CochoNoDia = {
  readonly jaLancado: CochoJaLancado | null;
  readonly fuso: string;
  readonly escolha: EscolhaNoCocho | null;
  readonly aoEscolher: (escolha: EscolhaNoCocho) => void;
};

function faltaNoCocho({ instrucao }: ParadaDaRota, sacos: number | null, cocho: CochoNoDia): string | undefined {
  if (instrucao.tipo === 'sem_peso_do_saco') return 'Falta o peso do saco do suplemento';
  if (sacos === null || sacos <= 0) return 'Informe a quantidade';
  return cocho.jaLancado !== null && cocho.escolha === null ? FALTA_A_ESCOLHA : undefined;
}

function DiferencaDoPlano({ sacos, plano }: { readonly sacos: number | null; readonly plano: number }) {
  const difere = sacos !== null && sacos > 0 && sacos !== plano;
  return (
    <p aria-live="polite" className="text-base leading-5">
      {difere ? diferencaDeSacos(sacos, plano) : ''}
    </p>
  );
}

function PlanoDoCocho(props: {
  readonly dicaId: string;
  readonly sacosDoPlano: number;
  readonly sacos: number | null;
  readonly anuncio: string;
  readonly aoUsar: () => void;
}) {
  const { dicaId, sacosDoPlano, sacos, anuncio, aoUsar } = props;
  return (
    <div className="flex flex-col gap-1">
      {sacos === sacosDoPlano ? (
        <p id={dicaId} className="flex min-h-12 items-center gap-2 text-base leading-5">
          <Check aria-hidden="true" size={20} />
          Igual ao plano: {sacosPorExtenso(sacosDoPlano)}
        </p>
      ) : (
        <button
          type="button"
          id={dicaId}
          onClick={aoUsar}
          className="flex min-h-12 items-center justify-center gap-2 border-2 border-input bg-secondary px-4 text-base leading-5 font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-card"
        >
          Do plano: {sacosPorExtenso(sacosDoPlano)} ·{' '}
          <span className="underline">{`Usar ${sacosDoPlano === 1 ? 'o 1' : `os ${String(sacosDoPlano)}`}`}</span>
        </button>
      )}
      <p className="sr-only" aria-live="polite">
        {anuncio}
      </p>
    </div>
  );
}

type PropsDoConteudo = {
  readonly parada: ParadaDaRota;
  readonly valores: ValoresDoCocho;
  readonly aoMudar: (valores: ValoresDoCocho) => void;
  readonly situacao: SituacaoDoSalvamento;
  readonly cocho: CochoNoDia;
};

function ConteudoDoFormulario({ parada, valores, aoMudar, situacao, cocho }: PropsDoConteudo) {
  const plano = parada.instrucao.tipo === 'sacos' ? parada.instrucao.sacos : null;
  const dicaId = useId();
  const [anuncio, setAnuncio] = useState('');
  const usarOPlano = (sacosDoPlano: number) => {
    aoMudar({ ...valores, sacos: sacosDoPlano });
    setAnuncio(`Quantidade preenchida com o plano: ${sacosPorExtenso(sacosDoPlano)}`);
    // O botão some ao igualar o plano: o foco volta ao campo, como pede a spec §5.1.
    document.getElementById(CAMPO_DE_SACOS)?.focus();
  };
  return (
    <>
      <CabecalhoDaInstrucao parada={parada} />
      <div className="flex flex-col gap-5 pt-1">
        <ContadorDeSacos
          rotulo="Quantos sacos colocou no cocho?"
          sacos={valores.sacos}
          dicaId={plano === null ? null : dicaId}
          aoMudar={(sacos) => {
            setAnuncio('');
            aoMudar({ ...valores, sacos });
          }}
        />
        {plano === null ? null : (
          <PlanoDoCocho
            dicaId={dicaId}
            sacosDoPlano={plano}
            sacos={valores.sacos}
            anuncio={anuncio}
            aoUsar={() => {
              usarOPlano(plano);
            }}
          />
        )}
        {plano === null ? null : <DiferencaDoPlano sacos={valores.sacos} plano={plano} />}
        <CamposDoCocho
          valores={valores}
          aoMudar={(parte) => {
            aoMudar({ ...valores, ...parte });
          }}
        />
        {cocho.jaLancado === null ? null : (
          <EscolhaDoCochoJaLancado
            jaLancado={cocho.jaLancado}
            fuso={cocho.fuso}
            sacos={valores.sacos}
            escolha={cocho.escolha}
            aoEscolher={cocho.aoEscolher}
          />
        )}
        <ErroDoLancamento situacao={situacao} />
      </div>
    </>
  );
}

function useCochoNoDia(parada: ParadaDaRota): CochoNoDia {
  const { campo, perfil, diaDoLancamento } = useFazendaNoCampo();
  const [jaLancado] = useState(() =>
    cochoJaLancadoNoDia(campo.foto, {
      cochoId: parada.cocho.id,
      suplementoId: parada.suplemento.id,
      dia: diaDoLancamento,
      usuario: perfil.usuario,
    }),
  );
  const [escolha, setEscolha] = useState<EscolhaNoCocho | null>(null);
  return { jaLancado, fuso: campo.foto.fuso, escolha, aoEscolher: setEscolha };
}

function corrigeLancamentoId({ jaLancado, escolha }: CochoNoDia): string | undefined {
  return jaLancado !== null && escolha === 'corrigir' ? jaLancado.ultimo.id : undefined;
}

export function FormularioDeDistribuicao({
  parada,
  subtitulo = parada.cocho.nome,
  modo = 'tela',
}: {
  readonly parada: ParadaDaRota;
  readonly subtitulo?: string;
  readonly modo?: 'tela' | 'embutido';
}) {
  const { fazendaId, modoCorrecao } = useFazendaNoCampo();
  const navegar = useNavigate();
  const base = `/campo/${fazendaId}`;
  const { situacao, salvar } = useSalvarLancamento(`${base}/distribuicao`);
  const cocho = useCochoNoDia(parada);
  const [valores, setDados] = useState<ValoresDoCocho>({
    sacos: null,
    cochoRuim: false,
    tem: false,
    antes: '',
    colocou: '',
    observacao: '',
  });
  const oQueFalta = faltaNoCocho(parada, valores.sacos, cocho);
  const aoSalvar = async () => {
    const local = await lerLocal();
    const modoDoDia = modoCorrecao === null ? 'hoje' : 'retroativo';
    const corrige = corrigeLancamentoId(cocho);
    await salvar(
      fatoDaDistribuicao(parada, valores, { modo: modoDoDia, local, corrigeLancamentoId: corrige }),
      `${corrige === undefined ? 'Salvo' : 'Corrigido'} · ${sacosPorExtenso(valores.sacos ?? 0)}`,
    );
  };
  const rodape = (
    <RodapeDoFormulario
      rotulo={valores.sacos === null ? 'Salvar' : `Salvar · ${sacosPorExtenso(valores.sacos)}`}
      aoSalvar={() => void aoSalvar()}
      aoFalar={() => void navegar(`${base}/voz?tela=distribuicao`)}
      {...(oQueFalta === undefined ? {} : { oQueFalta })}
      carregando={situacao.tipo === 'salvando'}
      {...(situacao.tipo === 'salvo' ? { confirmacao: situacao.texto } : {})}
    />
  );
  const conteudo = (
    <ConteudoDoFormulario parada={parada} valores={valores} aoMudar={setDados} situacao={situacao} cocho={cocho} />
  );
  if (modo === 'embutido') {
    return (
      <section aria-label={`Lançar ${subtitulo}`} className="flex flex-col gap-4">
        {conteudo}
        {rodape}
      </section>
    );
  }
  return (
    <TelaDoCampo titulo="Lançar distribuição" subtitulo={subtitulo} voltarPara={`${base}/distribuicao`} rodape={rodape}>
      {conteudo}
    </TelaDoCampo>
  );
}
