import { FileText } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

export const prancheta = 'T-293' as const;

const NUMERO = /^\d+$/;

function numeroDaBusca(texto: string | null): string | undefined {
  return texto !== null && NUMERO.test(texto) ? texto : undefined;
}

export function TelaEntregaDoPan() {
  const [busca] = useSearchParams();
  const ano = numeroDaBusca(busca.get('ano'));
  const versao = numeroDaBusca(busca.get('versao'));
  const titulo = ['Entregar o PAN', ano, versao === undefined ? undefined : `· v${versao}`]
    .filter((parte) => parte !== undefined)
    .join(' ');
  const voltar = { pathname: '..', search: ano === undefined ? '' : `?ano=${ano}` };
  return (
    <section aria-labelledby="titulo-da-entrega" className="flex flex-col gap-6 px-4 pt-8 pb-12 md:px-12">
      <h2 id="titulo-da-entrega" className="font-display text-titulo-1 font-semibold text-foreground">
        {titulo}
      </h2>
      <div className="flex max-w-[560px] flex-col items-start gap-3 border border-border bg-card p-6">
        <FileText aria-hidden="true" size={32} className="text-foreground" />
        <h3 className="font-display text-titulo-2 font-semibold text-foreground">
          O PDF da entrega ainda não está pronto
        </h3>
        <p className="font-body text-sm leading-5 text-muted-foreground">
          A entrega gera o PDF da versão publicada (nunca do rascunho), com a capa da Máxima, e registra quem recebeu.
          Enquanto isso, a versão publicada continua valendo para os celulares.
        </p>
        <Link
          to={voltar}
          relative="path"
          className="font-body text-sm leading-5 font-medium text-primary hover:underline"
        >
          Voltar ao PAN
        </Link>
      </div>
    </section>
  );
}
