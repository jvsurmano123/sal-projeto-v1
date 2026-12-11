import type { LeitorDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDadosDaTela } from '../../cliente/index.ts';
import { publicarFechamento, type PedidoDePublicarFechamento } from '../../../plataforma/leitura/formulaDaFazenda';

export type MesDoFechamento = { readonly ano: number; readonly mes: number };

export type PedidoDePublicacao = Omit<PedidoDePublicarFechamento, 'fazendaId'>;

const MESES_DO_ANO = 12;

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_permissao: 'Só o consultor responsável publica o fechamento desta fazenda.',
  sem_vinculo_com_a_fazenda: 'Sua conta não tem vínculo com esta fazenda.',
  sem_conexao: 'Sem conexão com a Central. Tente de novo quando o sinal voltar.',
  falha_no_servidor: 'A Central não respondeu. Tente de novo.',
  mes_no_futuro: 'Este mês ainda não fechou. Escolha um mês encerrado.',
};

function mesDaUrl(params: URLSearchParams): MesDoFechamento | undefined {
  const ano = params.get('ano');
  const mes = params.get('mes');
  if (ano === null || mes === null) return undefined;
  const numeroDoAno = Number(ano);
  const numeroDoMes = Number(mes);
  if (!Number.isInteger(numeroDoAno) || !Number.isInteger(numeroDoMes)) return undefined;
  if (numeroDoMes < 1 || numeroDoMes > MESES_DO_ANO) return undefined;
  return { ano: numeroDoAno, mes: numeroDoMes };
}

export function useFechamentoDoMes(ler: LeitorDoFechamentoDaTelaDeNutricao) {
  const [params, setParams] = useSearchParams();
  const escolhido = mesDaUrl(params);
  const ano = escolhido?.ano ?? 0;
  const mes = escolhido?.mes ?? 0;
  const lerDoMes = useCallback(
    (fazendaId: string) => ler(fazendaId, ano === 0 || mes === 0 ? undefined : { ano, mes }),
    [ler, ano, mes],
  );
  const leitura = useDadosDaTela(lerDoMes);
  const [gravando, setGravando] = useState<'sim' | 'nao'>('nao');
  const [erro, setErro] = useState<string | null>(null);

  const escolherMes = useCallback(
    (novo: MesDoFechamento) => {
      setParams((atuais) => {
        const proximos = new URLSearchParams(atuais);
        proximos.set('ano', String(novo.ano));
        proximos.set('mes', String(novo.mes));
        return proximos;
      });
    },
    [setParams],
  );

  const publicar = async (pedido: PedidoDePublicacao) => {
    setErro(null);
    setGravando('sim');
    const resultado = await publicarFechamento({ ...pedido, fazendaId: leitura.fazendaId });
    setGravando('nao');
    if (!resultado.ok) {
      setErro(MENSAGENS[resultado.erro.codigo] ?? 'O fechamento não foi publicado. Tente de novo.');
      return false;
    }
    return true;
  };

  return { leitura, mes: escolhido, escolherMes, publicar, gravando, erro };
}
