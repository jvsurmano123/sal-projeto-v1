import { ABAS_DO_NUCLEO, type AbaDoNucleo } from '../caminhos.ts';

export function AbaDaFazenda({ aba }: { readonly aba: AbaDoNucleo }) {
  const rotulo = ABAS_DO_NUCLEO.find((candidata) => candidata.id === aba)?.rotulo ?? '';
  return (
    <section className="flex flex-col gap-2 px-12 py-8">
      <h2 className="font-display text-titulo-2 font-semibold text-foreground">{rotulo}</h2>
      <p className="text-sm leading-5 text-muted-foreground">
        Em construção: a tela desta aba entra nas próximas entregas do Núcleo.
      </p>
    </section>
  );
}
