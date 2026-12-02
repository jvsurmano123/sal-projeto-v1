import type { ResumoDoPan } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { nomeDaPlanilha, planilhaDoPan } from '../planilhaDoPan.ts';

export function baixarArquivo(nome: string, conteudo: string, tipo: string) {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nome;
  link.click();
  URL.revokeObjectURL(endereco);
}

export function BotaoExportar({
  resumo,
  nomeDoSuplemento,
}: {
  readonly resumo: ResumoDoPan;
  readonly nomeDoSuplemento: (id: string) => string;
}) {
  return (
    <Botao
      variante="secundario"
      className="h-9 px-3.5"
      onClick={() => {
        baixarArquivo(
          nomeDaPlanilha(resumo.versao.ano, resumo.conteudo, resumo.versaoPublicada),
          planilhaDoPan(resumo, nomeDoSuplemento),
          'text/csv;charset=utf-8',
        );
      }}
    >
      Exportar
    </Botao>
  );
}
