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

function faltaNoCocho({ instrucao }: ParadaDaRota, sacos: number): string | undefined {
  if (instrucao.tipo === 'sem_peso_do_saco') return 'Falta o peso do saco do suplemento';
  return sacos <= 0 ? 'Informe a quantidade' : undefined;
}

export function FormularioDeDistribuicao({ parada }: { readonly parada: ParadaDaRota }) {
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
    const modo = modoCorrecao === null ? 'hoje' : 'retroativo';
    await salvar(fatoDaDistribuicao(parada, valores, { modo, local }), `Salvo · ${sacosPorExtenso(valores.sacos)}`);
  };

  return (
    <TelaDoCampo
      titulo="Lançar distribuição"
      subtitulo={parada.cocho.nome}
      voltarPara={`${base}/distribuicao`}
      rodape={
        <RodapeDoFormulario
          rotulo={`Salvar · ${sacosPorExtenso(valores.sacos)}`}
          aoSalvar={() => void aoSalvar()}
          aoFalar={() => void navegar(`${base}/voz?tela=distribuicao`)}
          {...(oQueFalta === undefined ? {} : { oQueFalta })}
          carregando={situacao.tipo === 'salvando'}
          {...(situacao.tipo === 'salvo' ? { confirmacao: situacao.texto } : {})}
        />
      }
    >
      <CabecalhoDaInstrucao parada={parada} />
      <div className="flex flex-col gap-5 pt-1">
        <ContadorDeSacos
          rotulo="Quantos sacos colocou no cocho?"
          sacos={valores.sacos}
          aoMudar={(sacos) => {
            setDados({ ...valores, sacos });
          }}
        />
        {parada.instrucao.tipo === 'sacos' ? (
          <p className="text-base leading-5">{diferencaDeSacos(valores.sacos, parada.instrucao.sacos)}</p>
        ) : null}
        <CamposDoCocho
          valores={valores}
          aoMudar={(parte) => {
            setDados({ ...valores, ...parte });
          }}
        />
        <ErroDoLancamento situacao={situacao} />
      </div>
    </TelaDoCampo>
  );
}
