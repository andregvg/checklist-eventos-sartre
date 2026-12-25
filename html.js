// HTML seguro: todo valor é tratado, menos o que já veio de html``.
class Html extends String {}

const seguro = v => {
  if (v instanceof Html) return v;
  if (Array.isArray(v)) return v.map(seguro).join('');
  if (v === null || v === undefined || v === false) return '';
  return String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
};

export const html = (partes, ...valores) => new Html(String.raw({ raw: partes }, ...valores.map(seguro)));
