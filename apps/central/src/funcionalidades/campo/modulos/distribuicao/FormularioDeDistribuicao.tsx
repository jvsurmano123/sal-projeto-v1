import { cochoJaLancadoNoDia, type CochoJaLancado, type ParadaDaRota } from '@central/dominio';
import { RodapeDoFormulario } from '@central/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CabecalhoDaInstrucao } from './apoio/CabecalhoDaInstrucao.tsx';
import { CamposDoCocho } from './apoio/CamposDoCocho.tsx';
import { ContadorDeSacos } from './apoio/ContadorDeSacos.tsx';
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

function faltaNoCocho({ instrucao }: ParadaDaRota, sacos: number, cocho: CochoNoDia): string | undefined {
  if (instrucao.tipo === 'sem_peso_do_saco') return 'Falta o peso do saco do suplemento';
  if (sacos <= 0) return 'Informe a quantidade';
  return cocho.jaLancado !== null && cocho.escolha === null ? FALTA_A_ESCOLHA : undefined;
}

function ConteudoDoFormulario({
  parada,
  valores,
  aoMudar,
  situacao,
  cocho,
}: {
  readonly parada: ParadaDaRota;
  readonly valores: ValoresDoCocho;
  readonly aoMudar: (valores: ValoresDoCocho) => void;
  readonly situacao: SituacaoDoSalvamento;
  readonly cocho: CochoNoDia;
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
    sacos: parada.instrucao.tipo === 'sacos' ? parada.instrucao.sacos : 0,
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
      `${corrige === undefined ? 'Salvo' : 'Corrigido'} · ${sacosPorExtenso(valores.sacos)}`,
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
