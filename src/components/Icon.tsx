/** Mostra um ícone SVG do layout. */
export default function Icon({ svg }: { svg: string }) {
  return <span className="ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}
