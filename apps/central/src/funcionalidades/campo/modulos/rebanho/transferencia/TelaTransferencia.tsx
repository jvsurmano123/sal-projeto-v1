import { cabecasDoLote, type LoteDoCampo, type PacoteDoCampo } from '@central/dominio';
import { useNavigate } from 'react-router';
import { numero } from '../../../componentes/formatos.ts';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { nomeDoPasto } from '../apoioDoRebanho.ts';
import { useLotesDoRebanho } from '../useLotesDoRebanho.ts';
import { somaDosDestinos, type EstadoDaTransferencia } from './estadoDaTransferencia.ts';
import { PassoAtual } from './PassoAtual.tsx';
import { PassosDaTransferencia } from './PassosDaTransferencia.tsx';
import { RodapeDaTransferencia } from './RodapeDaTransferencia.tsx';
import { useTransferencia } from './useTransferencia.ts';

export const prancheta = 'T-543' as const;

function juntarNomes(nomes: ReadonlyArray<string>): string {
  const ultimo = nomes.at(-1) ?? '';
  return nomes.length < 2 ? ultimo : `${nomes.slice(0, -1).join(', ')} e ${ultimo}`;
}

function resumoDoResultado(
  foto: PacoteDoCampo,
  origem: LoteDoCampo | undefined,
  estado: EstadoDaTransferencia,
): string {
  if (origem === undefined) return '';
  const soma = somaDosDestinos(estado, cabecasDoLote(origem));
  const pastos = estado.destinos.map(({ pastoId }) => nomeDoPasto(foto, pastoId));
  return `${numero(soma)} animais transferidos para ${juntarNomes(pastos)}.`;
}

type DadosDoSubtitulo = {
  readonly foto: PacoteDoCampo;
  readonly origem: LoteDoCampo | undefined;
  readonly estado: EstadoDaTransferencia;
  readonly retiro: string | null;
};

function subtituloDoPasso({ foto, origem, estado, retiro }: DadosDoSubtitulo): string {
  if (estado.passo === 'revisao') return 'Confira antes de confirmar';
  if (estado.passo === 'destino' && origem !== undefined) {
    return `${origem.nome} · ${numero(cabecasDoLote(origem))} cab · ${nomeDoPasto(foto, origem.pastoId)}`;
  }
  return retiro ?? 'Todos os retiros';
}

export function TelaTransferencia() {
  const { campo, online, diaDoLancamento, fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  const { retiroNome } = useLotesDoRebanho();
  const controle = useTransferencia();
  const { estado, origem, lancamento } = controle;
  const situacao = campo.fila.find(({ lancamento: item }) => item.id === lancamento.salvo?.id)?.situacao ?? null;
  const emResultado = estado.passo === 'resultado';
  const rodape = emResultado ? undefined : (
    <RodapeDaTransferencia
      passo={estado.passo}
      oQueFalta={controle.oQueFalta}
      carregando={lancamento.carregando}
      pedido={controle.precisaDeAprovacao}
      aoVoltar={controle.voltar}
      aoAvancar={controle.avancar}
    />
  );
  const subtitulo = emResultado
    ? undefined
    : subtituloDoPasso({ foto: campo.foto, origem, estado, retiro: retiroNome });
  return (
    <TelaDoCampo
      titulo="Transferência"
      voltarPara={controle.base}
      {...(subtitulo === undefined ? {} : { subtitulo })}
      {...(rodape === undefined ? {} : { rodape })}
    >
      {emResultado ? null : <PassosDaTransferencia passo={estado.passo} />}
      <PassoAtual
        foto={campo.foto}
        lotes={controle.lotes}
        origem={origem}
        dia={diaDoLancamento}
        estado={estado}
        aoMudar={controle.setEstado}
        precisaDeAprovacao={controle.precisaDeAprovacao}
        decisao={controle.decisao}
        online={online}
        resultado={{
          salvo: lancamento.salvo,
          erro: lancamento.erro,
          situacao,
          resumo: resumoDoResultado(campo.foto, origem, estado),
          aoCorrigir: controle.corrigir,
          aoNova: controle.nova,
          aoConcluir: controle.concluir,
          aoPendencias: () => {
            void navegar(`/campo/${fazendaId}/pendencias`);
          },
        }}
      />
    </TelaDoCampo>
  );
}
