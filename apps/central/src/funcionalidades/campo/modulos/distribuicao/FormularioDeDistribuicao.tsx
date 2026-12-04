import type { ParadaDaRota } from '@central/dominio';
import { RodapeDoFormulario } from '@central/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CabecalhoDaInstrucao } from './apoio/CabecalhoDaInstrucao.tsx';
import { CamposDoCocho } from './apoio/CamposDoCocho.tsx';
import { ContadorDeSacos } from './apoio/ContadorDeSacos.tsx';
import { ErroDoLancamento } from './apoio/ErroDoLancamento.tsx';
import { fatoDaDistribuicao, type ValoresDoCocho } from './apoio/fatoDaDistribuicao.ts';
import { lerLocal } from './apoio/lerLocal.ts';
import { diferencaDeSacos, sacosPorExtenso } from './apoio/numeros.ts';
import { useSalvarLancamento } from './apoio/useSalvarLancamento.ts';

type SituacaoDoSalvamento = ReturnType<typeof useSalvarLancamento>['situacao'];

function faltaNoCocho({ instrucao }: ParadaDaRota, sacos: number): string | undefined {
  if (instrucao.tipo === 'sem_peso_do_saco') return 'Falta o peso do saco do suplemento';
  return sacos <= 0 ? 'Informe a quantidade' : undefined;
}

function ConteudoDoFormulario({
  parada,
  valores,
  aoMudar,
  situacao,
}: {
  readonly parada: ParadaDaRota;
  readonly valores: ValoresDoCocho;
  readonly aoMudar: (valores: ValoresDoCocho) => void;
  readonly situacao: SituacaoDoSalvamento;
}) {
  return (
    <>
      <CabecalhoDaInstrucao parada={parada} />
      <div className="flex flex-col gap-5 pt-1">
        <ContadorDeSacos
          rotulo="Quantos sacos colocou no cocho?"
          sacos={valores.sacos}
          aoMudar={(sacos) => {
            aoMudar({ ...valores, sacos });
          }}
        />
        {parada.instrucao.tipo === 'sacos' ? (
          <p className="text-base leading-5">{diferencaDeSacos(valores.sacos, parada.instrucao.sacos)}</p>
        ) : null}
        <CamposDoCocho
          valores={valores}
          aoMudar={(parte) => {
            aoMudar({ ...valores, ...parte });
          }}
        />
        <ErroDoLancamento situacao={situacao} />
      </div>
    </>
  );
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
  const [valores, setDados] = useState<ValoresDoCocho>({
    sacos: parada.instrucao.tipo === 'sacos' ? parada.instrucao.sacos : 0,
    cochoRuim: false,
    tem: false,
    antes: '',
    colocou: '',
    observacao: '',
  });
  const oQueFalta = faltaNoCocho(parada, valores.sacos);
  const aoSalvar = async () => {
    const local = await lerLocal();
    const modoDoDia = modoCorrecao === null ? 'hoje' : 'retroativo';
    await salvar(
      fatoDaDistribuicao(parada, valores, { modo: modoDoDia, local }),
      `Salvo · ${sacosPorExtenso(valores.sacos)}`,
    );
  };
  const rodape = (
    <RodapeDoFormulario
      rotulo={`Salvar · ${sacosPorExtenso(valores.sacos)}`}
      aoSalvar={() => void aoSalvar()}
      aoFalar={() => void navegar(`${base}/voz?tela=distribuicao`)}
      {...(oQueFalta === undefined ? {} : { oQueFalta })}
      carregando={situacao.tipo === 'salvando'}
      {...(situacao.tipo === 'salvo' ? { confirmacao: situacao.texto } : {})}
    />
  );
  const conteudo = <ConteudoDoFormulario parada={parada} valores={valores} aoMudar={setDados} situacao={situacao} />;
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
