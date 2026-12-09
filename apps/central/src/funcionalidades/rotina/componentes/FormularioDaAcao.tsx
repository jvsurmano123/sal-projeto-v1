import { AREAS_DA_ACAO, PRIORIDADES_DA_ACAO, type AcaoDoPlano, type NovaAcao } from '@central/dominio';
import { Botao } from '@central/ui';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import {
  AvisoDoEnvio,
  Entrada,
  Escolha,
  Gaveta,
  somarDias,
  TextoLongo,
  useEnvio,
  useFazendasDaCarteira,
  useLeitura,
} from '../../comum';
import { ROTULO_DA_AREA, ROTULO_DA_PRIORIDADE } from '../textos.ts';

const PRAZO_SUGERIDO = 7;

export type OrigemDaNovaAcao = Pick<AcaoDoPlano, 'origem' | 'origemId' | 'titulo'> & {
  readonly fazendaId: string;
  readonly retiroId?: string | null;
};

type Props = {
  readonly origem?: OrigemDaNovaAcao | undefined;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
};

function escolhida<V extends string>(valores: ReadonlyArray<V>, valor: string, padrao: V): V {
  return valores.find((candidato) => candidato === valor) ?? padrao;
}

function retiroDaOrigem(origem: OrigemDaNovaAcao | undefined): string | null {
  return origem?.retiroId ?? null;
}

function useNovaAcao({ origem, aoGravar }: Props) {
  const { gestao } = useCasosDeUso();
  const { fazendas } = useFazendasDaCarteira();
  const { situacao, enviar } = useEnvio(aoGravar);
  const [acao, setAcao] = useState<NovaAcao>(() => ({
    id: gestao.novoId(),
    fazendaId: origem?.fazendaId ?? '',
    titulo: origem?.titulo ?? '',
    detalhe: '',
    area: 'gestao',
    prioridade: 'media',
    origem: origem?.origem ?? 'avulsa',
    origemId: origem?.origemId ?? null,
    retiroId: retiroDaOrigem(origem),
    prazo: somarDias(gestao.hoje(), PRAZO_SUGERIDO),
    responsavelId: '',
  }));
  const fazendaId = acao.fazendaId === '' ? (fazendas[0]?.fazendaId ?? '') : acao.fazendaId;
  const nomes = useLeitura(
    useCallback(
      () => (fazendaId === '' ? Promise.resolve({ ok: true as const, valor: [] }) : gestao.lerNomes(fazendaId)),
      [gestao, fazendaId],
    ),
  );
  const pessoas = nomes.situacao.tipo === 'pronta' ? nomes.situacao.valor : [];
  const responsavelId = acao.responsavelId === '' ? (pessoas[0]?.usuarioId ?? '') : acao.responsavelId;
  const completa = { ...acao, fazendaId, responsavelId, titulo: acao.titulo.trim() };
  return {
    acao: completa,
    fazendas,
    pessoas,
    situacao,
    mudar: (mudanca: Partial<NovaAcao>) => {
      setAcao((anterior) => ({ ...anterior, ...mudanca }));
    },
    criar: () => {
      enviar(gestao.enviarAcao, { id: acao.id, comando: { tipo: 'criar', acao: completa } });
    },
  };
}

type Formulario = ReturnType<typeof useNovaAcao>;

function CamposDeQuem({ acao, fazendas, pessoas, mudar, origem }: Formulario & Pick<Props, 'origem'>) {
  return (
    <>
      <Escolha
        rotulo="Fazenda"
        valor={acao.fazendaId}
        disabled={origem !== undefined}
        opcoes={fazendas.map(({ fazendaId, nome }) => ({ valor: fazendaId, rotulo: nome }))}
        aoMudar={(fazendaId) => {
          mudar({ fazendaId, responsavelId: '' });
        }}
      />
      <Escolha
        rotulo="Responsável"
        valor={acao.responsavelId}
        opcoes={pessoas.map(({ usuarioId, nome, papel }) => ({ valor: usuarioId, rotulo: `${nome} · ${papel}` }))}
        aoMudar={(responsavelId) => {
          mudar({ responsavelId });
        }}
      />
    </>
  );
}

function CamposDoQue({ acao, mudar }: Formulario) {
  return (
    <>
      <Entrada
        rotulo="O que fazer"
        valor={acao.titulo}
        aoMudar={(titulo) => {
          mudar({ titulo });
        }}
      />
      <TextoLongo
        rotulo="Detalhe"
        valor={acao.detalhe}
        aoMudar={(detalhe) => {
          mudar({ detalhe });
        }}
      />
      <Escolha
        rotulo="Área"
        valor={acao.area}
        opcoes={AREAS_DA_ACAO.map((area) => ({ valor: area, rotulo: ROTULO_DA_AREA[area] }))}
        aoMudar={(area) => {
          mudar({ area: escolhida(AREAS_DA_ACAO, area, 'gestao') });
        }}
      />
      <Escolha
        rotulo="Prioridade"
        valor={acao.prioridade}
        opcoes={PRIORIDADES_DA_ACAO.map((valor) => ({ valor, rotulo: ROTULO_DA_PRIORIDADE[valor] }))}
        aoMudar={(prioridade) => {
          mudar({ prioridade: escolhida(PRIORIDADES_DA_ACAO, prioridade, 'media') });
        }}
      />
      <Entrada
        rotulo="Prazo"
        type="date"
        valor={acao.prazo}
        aoMudar={(prazo) => {
          mudar({ prazo });
        }}
      />
    </>
  );
}

export function FormularioDaAcao(props: Props) {
  const formulario = useNovaAcao(props);
  const { acao, situacao } = formulario;
  const pronta = [acao.fazendaId, acao.responsavelId, acao.titulo, acao.prazo].every((campo) => campo !== '');
  return (
    <Gaveta
      titulo="Nova ação"
      aoFechar={props.aoFechar}
      rodape={
        <Botao disabled={!pronta} carregando={situacao.tipo === 'enviando'} onClick={formulario.criar}>
          Criar ação
        </Botao>
      }
    >
      <CamposDeQuem {...formulario} origem={props.origem} />
      <CamposDoQue {...formulario} />
      <AvisoDoEnvio situacao={situacao} />
    </Gaveta>
  );
}
