/** mientras carga una sección del painel: bloques grises en lugar de una pantalla quieta */
export default function Loading() {
  return (
    <div className="pn-skeleton" aria-busy="true">
      {[120, 220, 160].map((h, i) => <div key={i} className="pn-card" style={{ height: h }} />)}
    </div>
  );
}
