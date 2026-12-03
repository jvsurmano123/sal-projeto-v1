import { Botao } from '@central/ui';

export type ResultadoDaAcao =
  | { readonly tipo: 'salvando' | 'publicando'; readonly situacao: 'feito' }
  | { readonly tipo: 'salvando' | 'publicando'; readonly situacao: 'falhou'; readonly codigo: string };

const MENSAGEM_DE_FALHA: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem sinal: nada foi enviado. O rascunho continua nesta tela; tente de novo com internet.',
  acao_fora_do_papel_na_equipe: 'Só a diretoria técnica salva e publica os Padrões Máxima.',
  conteudo_invalido: 'O rascunho tem item inválido. Corrija os campos em vermelho e publique de novo.',
  vigencia_antes_da_versao_vigente: 'A versão em uso começou depois de hoje. Fale com o suporte.',
  versao_desatualizada:
    'Outra pessoa alterou este documento enquanto você editava. Recarregue a página; nada foi sobrescrito.',
  rascunho_desatualizado:
    'Outra pessoa alterou este documento enquanto você editava. Recarregue a página; nada foi sobrescrito.',
  sem_rascunho: 'Não há rascunho para publicar. Altere algum valor e salve antes.',
};

function mensagemDaFalha(codigo: string) {
  return MENSAGEM_DE_FALHA[codigo] ?? 'O servidor não respondeu. Tente de novo em alguns minutos.';
}

export function AvisoDoResultado(props: {
  readonly resultado: ResultadoDaAcao | null;
  readonly aoTentarDeNovo: () => void;
}) {
  const { resultado } = props;
  if (resultado === null) return null;
  if (resultado.situacao === 'feito') {
    return (
      <p role="status" className="border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm leading-5 text-foreground">
        {resultado.tipo === 'salvando'
          ? 'Rascunho salvo. Nada muda nas fazendas até publicar.'
          : 'Nova versão publicada. Os cálculos vivos já usam esta versão; planos publicados mantêm a deles.'}
      </p>
    );
  }
  return (
    <div role="alert" className="flex items-center gap-4 border-l-3 border-destructive bg-status-danger-soft p-3">
      <p className="grow text-sm leading-5 text-foreground">{mensagemDaFalha(resultado.codigo)}</p>
      {resultado.codigo === 'sem_conexao' ? (
        <Botao variante="secundario" onClick={props.aoTentarDeNovo}>
          Tentar de novo
        </Botao>
      ) : null}
    </div>
  );
}
