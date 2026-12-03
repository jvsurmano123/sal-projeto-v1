import { RodapeDoFormulario } from '@central/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { diaCurto } from '../../componentes/formatos.ts';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { fatoDaBatida, resumoDaBatida, type OpcaoDeBatida, type ValoresDaBatida } from './apoio/calculosDaBatida.ts';
import { CamposDaBatida } from './apoio/CamposDaBatida.tsx';
import { ErroDoLancamento } from './apoio/ErroDoLancamento.tsx';
import { sacosPorExtenso } from './apoio/numeros.ts';
import { useSalvarLancamento } from './apoio/useSalvarLancamento.ts';

export type PropsFormularioDaBatida = {
  readonly opcao: OpcaoDeBatida;
  readonly opcoes: ReadonlyArray<OpcaoDeBatida>;
  readonly aoTrocarSuplemento: (suplementoId: string) => void;
};

export function FormularioDaBatida({ opcao, opcoes, aoTrocarSuplemento }: PropsFormularioDaBatida) {
  const { fazendaId, campo, diaDoLancamento, nomeDaFazenda } = useFazendaNoCampo();
  const navegar = useNavigate();
  const base = `/campo/${fazendaId}`;
  const { situacao, salvar } = useSalvarLancamento(base);
  const [valores, setValores] = useState<ValoresDaBatida>({ sacosTexto: '', extras: [], observacao: '' });
  const resumo = resumoDaBatida(campo.foto, opcao, valores);
  const { sacos, oQueFalta } = resumo;

  const registrar = async () => {
    if (sacos === null) return;
    await salvar(fatoDaBatida(opcao, sacos, valores), `Registrado · ${sacosPorExtenso(sacos)}`);
  };

  return (
    <TelaDoCampo
      titulo="Batida"
      subtitulo={`${nomeDaFazenda} · ${diaCurto(diaDoLancamento)}`}
      rodape={
        <RodapeDoFormulario
          rotulo={sacos === null ? 'Registrar batida' : `Registrar ${sacosPorExtenso(sacos)}`}
          aoSalvar={() => void registrar()}
          aoFalar={() => void navegar(`${base}/voz?tela=batida`)}
          {...(oQueFalta === undefined ? {} : { oQueFalta })}
          carregando={situacao.tipo === 'salvando'}
          {...(situacao.tipo === 'salvo' ? { confirmacao: situacao.texto } : {})}
        />
      }
    >
      <CamposDaBatida
        opcoes={opcoes}
        opcao={opcao}
        insumos={campo.foto.insumos}
        valores={valores}
        resumo={resumo}
        aoTrocarSuplemento={aoTrocarSuplemento}
        aoMudar={(parte) => {
          setValores({ ...valores, ...parte });
        }}
      />
      <ErroDoLancamento situacao={situacao} />
    </TelaDoCampo>
  );
}
