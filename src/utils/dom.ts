export const $ = (id: string) => document.getElementById(id)!;

export const isTyping = (): boolean => {
  const t = document.activeElement?.tagName?.toLowerCase();
  const typ = document.activeElement?.getAttribute('type') || '';
  return t === 'textarea' || (t === 'input' && !['button','range'].includes(typ));
};


