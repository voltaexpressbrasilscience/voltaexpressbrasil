/*
 * C8: a seta entre duas cidades. Quem vê, vê "→"; quem ouve, ouve "para": cada leitor de tela trata a seta de um jeito.
 */
const SetaDoTrajeto = ({ className }: { className?: string }) => (
  <>
    <span aria-hidden="true" className={className}>→</span>
    <span className="sr-only">para</span>
  </>
);

export default SetaDoTrajeto;
