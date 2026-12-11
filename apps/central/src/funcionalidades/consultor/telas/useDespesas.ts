import type { ComandoDaDespesa } from '@central/dominio';
import { TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64 } from '@central/contratos';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { textoDaFalha, type SituacaoDoEnvio } from '../../comum';
import type { DespesaDoFormulario } from '../componentes/formularioDaDespesa.ts';
import type { DespesasDoMes, LancamentoDeDespesa } from '../tipos.ts';

export type SituacaoDoRelatorio =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'gerando' }
  | { readonly tipo: 'pronto'; readonly url: string; readonly competencia: string }
  | { readonly tipo: 'falhou'; readonly texto: string };

type Consultor = ReturnType<typeof useCasosDeUso>['consultor'];

function comandoDaDespesa(entrada: {
  readonly tipo: 'lancar' | 'corrigir';
  readonly despesa: DespesaDoFormulario;
  readonly id: string;
  readonly fotoRef: string | null;
  readonly valorPadraoPorKm: number | null;
}): ComandoDaDespesa {
  const { tipo, despesa, id, fotoRef, valorPadraoPorKm } = entrada;
  return {
    tipo,
    despesa: {
      id,
      dia: despesa.diaIso,
      categoria: despesa.categoria,
      km: despesa.km,
      valor: despesa.valor,
      detalhe: despesa.detalhe,
      fotoRef,
      visitaId: despesa.visitaId,
      repassar: despesa.repassar,
      semComprovante: despesa.semComprovante,
      motivoSemComprovante: despesa.motivoSemComprovante,
      valorPorKm: despesa.valorPorKm,
      valorPadraoPorKm,
      motivoDoAjuste: despesa.motivoDoAjuste,
      partes: despesa.partes.map(({ clienteId, valor, repassar }) => ({ id: null, clienteId, valor, repassar })),
    },
  };
}

function falhaDaFotoGrande(despesa: DespesaDoFormulario): string | null {
  const grande = despesa.foto !== null && despesa.foto.length > TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64;
  return grande ? textoDaFalha({ codigo: 'recusado', motivo: 'anexo_grande' }) : null;
}

async function guardarFoto(consultor: Consultor, despesaId: string, jpegBase64: string) {
  return consultor.enviarAnexoDaDespesa({ despesaId, jpegBase64 });
}

export function useLancamentoDeDespesa(despesas: DespesasDoMes, atualizar: () => void) {
  const { consultor, gestao } = useCasosDeUso();
  const chaves = useRef(new Map<string, string>());
  const [situacao, setSituacao] = useState<SituacaoDoEnvio>({ tipo: 'parado' });
  const [ultimo, setUltimo] = useState<'lancada' | 'reenviada'>('lancada');
  const limpar = () => {
    setSituacao({ tipo: 'parado' });
    setUltimo('lancada');
  };
  const lancar = async (despesa: DespesaDoFormulario, corrigindo: LancamentoDeDespesa | null): Promise<boolean> => {
    const fotoGrande = falhaDaFotoGrande(despesa);
    if (fotoGrande !== null) {
      setSituacao({ tipo: 'falhou', texto: fotoGrande });
      return false;
    }
    setSituacao({ tipo: 'enviando' });
    const id = corrigindo?.id ?? gestao.novoId();
    let fotoRef = despesa.fotoRef;
    if (despesa.foto !== null) {
      const anexo = await guardarFoto(consultor, id, despesa.foto);
      if (!anexo.ok) {
        setSituacao({ tipo: 'falhou', texto: textoDaFalha(anexo.erro) });
        return false;
      }
      fotoRef = anexo.valor.caminho;
    }
    const tipo = corrigindo === null ? 'lancar' : 'corrigir';
    const comando = comandoDaDespesa({ tipo, despesa, id, fotoRef, valorPadraoPorKm: despesas.valorPorKm });
    const conteudo = JSON.stringify(comando);
    const chave = chaves.current.get(conteudo) ?? gestao.novoId();
    chaves.current.set(conteudo, chave);
    const resultado = await consultor.enviarDespesa({ chave, id, comando });
    if (!resultado.ok) {
      setSituacao({ tipo: 'falhou', texto: textoDaFalha(resultado.erro) });
      return false;
    }
    chaves.current.delete(conteudo);
    setSituacao({ tipo: 'gravado' });
    setUltimo(corrigindo === null ? 'lancada' : 'reenviada');
    atualizar();
    return true;
  };
  return { situacao, ultimo, lancar, limpar };
}

export function useEnvioDoMes(despesas: DespesasDoMes, atualizar: () => void) {
  const { consultor, gestao } = useCasosDeUso();
  const [situacao, setSituacao] = useState<SituacaoDoEnvio>({ tipo: 'parado' });
  const enviar = async () => {
    setSituacao({ tipo: 'enviando' });
    const resultado = await consultor.enviarMesDasDespesas({ chave: gestao.novoId(), mes: despesas.mesIso });
    if (!resultado.ok) {
      setSituacao({ tipo: 'falhou', texto: textoDaFalha(resultado.erro) });
      return;
    }
    setSituacao({ tipo: 'gravado' });
    atualizar();
  };
  return { situacao, enviar };
}

export function useRelatorioDeReembolso(despesas: DespesasDoMes) {
  const { consultor } = useCasosDeUso();
  const [situacao, setSituacao] = useState<SituacaoDoRelatorio>({ tipo: 'parado' });
  const gerar = async () => {
    setSituacao({ tipo: 'gerando' });
    const documento = await consultor.gerarRelatorioDeReembolso({ competencia: despesas.mesIso });
    setSituacao(
      documento.ok
        ? { tipo: 'pronto', url: documento.valor.url, competencia: documento.valor.competencia }
        : { tipo: 'falhou', texto: textoDaFalha(documento.erro) },
    );
  };
  return { situacao, gerar };
}

export function textoDoMes(iso: string): string {
  const formato = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return formato.format(Date.parse(`${iso.slice(0, 7)}-01T12:00:00Z`));
}
