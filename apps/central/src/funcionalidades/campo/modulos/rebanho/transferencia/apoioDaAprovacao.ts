import type { TransferenciaPendente } from '@central/dominio';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../../../dados/ProvedorDoCampo.tsx';
import { lerInteiro } from '../../rebanho/apoioDoRebanho.ts';

export type Quantidades = Readonly<Record<string, string>>;

const MOTIVOS_DA_RECUSA: Readonly<Record<string, string>> = {
  transferencia_antes_dos_dois_dias:
    'Ainda não passaram dois dias desde o envio ao servidor. O capataz do retiro de destino pode receber agora.',
  transferencia_so_pelo_capataz_do_destino: 'Só o capataz do retiro de destino pode receber esta transferência.',
  transferencia_para_retiro_sem_capataz: 'Este retiro não tem capataz; o gerente ou o dono pode receber.',
  nao_pode_decidir_o_proprio_lancamento: 'Quem lançou não pode decidir o próprio lançamento.',
  transferencia_sem_retiro_de_destino: 'O pasto de destino não tem retiro; confira a transferência.',
};

export function motivoDaRecusa(codigo: string): string | null {
  return MOTIVOS_DA_RECUSA[codigo] ?? null;
}

function quantidadesIniciais(pendente: TransferenciaPendente): Quantidades {
  return Object.fromEntries(pendente.cabecasPorPasto.map(({ pastoId, cabecas }) => [pastoId, String(cabecas)]));
}

function somaDas(quantidades: Quantidades): number {
  return Object.values(quantidades).reduce((soma, texto) => soma + (lerInteiro(texto) ?? 0), 0);
}

export function pastosDoDestino(
  foto: ReturnType<typeof useFazendaNoCampo>['campo']['foto'],
  pendente: TransferenciaPendente,
) {
  const primeiro = pendente.pastosDeDestino[0];
  const pasto = foto.pastos.find(({ id }) => id === primeiro);
  return foto.pastos.filter(({ id, retiroId }) => retiroId === pasto?.retiroId && id !== pendente.pastoDeOrigemId);
}

export function useAprovacaoDaAlocacao(pendente: TransferenciaPendente) {
  const { campo, fazendaId, online, sincronizar } = useFazendaNoCampo();
  const { decidirLancamentoNoServidor } = useCasosDoCampo();
  const navegar = useNavigate();
  const [quantidades, setQuantidades] = useState<Quantidades>(quantidadesIniciais(pendente));
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const soma = somaDas(quantidades);
  const alocacao = Object.entries(quantidades).flatMap(([pastoId, texto]) => {
    const cabecas = lerInteiro(texto);
    return cabecas !== null && cabecas > 0 ? [{ pastoId, cabecas }] : [];
  });
  const decidir = async (decisao: 'aprovado' | 'rejeitado') => {
    setErro(null);
    setEnviando(true);
    const resultado = await decidirLancamentoNoServidor({
      fazendaId,
      eventoId: pendente.eventoId,
      decisao,
      motivo: decisao === 'rejeitado' ? motivo.trim() : null,
      ...(decisao === 'aprovado' ? { alocacao } : {}),
    });
    setEnviando(false);
    if (!resultado.ok) {
      setErro(motivoDaRecusa(resultado.erro.codigo) ?? 'Não deu para decidir agora. Confira o sinal e tente de novo.');
      return;
    }
    if (online) void sincronizar();
    void navegar(`/campo/${fazendaId}/rebanho/transferencias`);
  };
  return {
    foto: campo.foto,
    pastos: pastosDoDestino(campo.foto, pendente),
    quantidades,
    setQuantidades,
    motivo,
    setMotivo,
    erro,
    enviando,
    soma,
    alocacao,
    decidir,
  };
}
