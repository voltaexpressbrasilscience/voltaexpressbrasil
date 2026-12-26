import { CONTATO } from "@/lib/privacidade";

/** E-mail de contato no meio do texto. Em tela estreita, só quebra antes do @ (WCAG 1.4.12: sem rolar de lado). */
const EmailContato = () => {
  const [nome, dominio] = CONTATO.email.split("@");
  return (
    <a href={`mailto:${CONTATO.email}`} aria-label={CONTATO.email} className="text-primary underline [overflow-wrap:anywhere]">
      {nome}
      <wbr />@{dominio}
    </a>
  );
};

export default EmailContato;
