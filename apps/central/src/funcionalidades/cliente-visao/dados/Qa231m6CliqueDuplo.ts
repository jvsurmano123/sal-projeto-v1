export function baixarPdfDoPbc(nome: string, base64: string): void {
  const bytes = Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const ancora = document.createElement('a');
  ancora.href = url;
  ancora.download = nome;
  ancora.click();
  ancora.click();
  URL.revokeObjectURL(url);
}
