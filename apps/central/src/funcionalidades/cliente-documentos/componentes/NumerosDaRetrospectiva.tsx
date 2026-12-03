import type { DadosDaRetrospectivaDaTelaDeDocumentos } from '@central/aplicacao';
import { FaixaDeNumeros, Numero, decimalPtBr, inteiroPtBr } from '../../cliente/index.ts';

export function NumerosDaRetrospectiva({ conteudo }: { readonly conteudo: DadosDaRetrospectivaDaTelaDeDocumentos }) {
  const saldo = conteudo.cabecasNoFim - conteudo.cabecasNoInicio;
  const estimada = conteudo.lotesSemPesagem > 0;
  return (
    <FaixaDeNumeros>
      <Numero
        rotulo="Cabeças no fim do ano"
        valor={inteiroPtBr(conteudo.cabecasNoFim)}
        detalhe={`${saldo >= 0 ? '+' : '−'}${inteiroPtBr(Math.abs(saldo))} desde ${inteiroPtBr(conteudo.cabecasNoInicio)} no início`}
      />
      <Numero rotulo="Abates" valor={inteiroPtBr(conteudo.abates)} unidade="cab" />
      <Numero
        rotulo="Desvio do plano"
        valor={`${conteudo.desvioDoPlanoPercentual > 0 ? '+' : ''}${String(conteudo.desvioDoPlanoPercentual)}%`}
        tom={Math.abs(conteudo.desvioDoPlanoPercentual) > 10 ? 'warning' : 'ok'}
        detalhe="real em relação ao Plano Tático"
      />
      <Numero
        rotulo="Lotação"
        valor={`${estimada ? '≈ ' : ''}${decimalPtBr(conteudo.lotacaoUaPorHa, 2)}`}
        unidade="UA/ha"
        tom={estimada ? 'estimado' : 'neutro'}
        detalhe={estimada ? `${String(conteudo.lotesSemPesagem)} lotes sem pesagem` : undefined}
      />
    </FaixaDeNumeros>
  );
}
