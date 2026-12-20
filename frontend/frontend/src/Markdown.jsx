// A small, safe formatter: it builds React elements, never raw HTML
const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/;

const inline = (text) =>
  text.split(INLINE).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    const [, label, url] = part.match(/^\[(.+)\]\((.+)\)$/);
    return <a key={i} href={url} target="_blank" rel="noopener noreferrer">{label}</a>;
  });

const TYPES = [
  ['h3', /^#\s+/],
  ['h4', /^##\s+/],
  ['blockquote', /^>\s?/],
  ['ul', /^[-*]\s+/],
  ['ol', /^\d+\.\s+/],
];

export default function Markdown({ text }) {
  const blocks = [];
  for (const line of text.split(/\r?\n/)) {
    const [type, mark] = TYPES.find(([, pattern]) => pattern.test(line)) || ['p', null];
    const content = mark ? line.replace(mark, '') : line;
    const last = blocks.at(-1);
    if (!line.trim()) blocks.push({ type: 'gap' });
    else if (last?.type === type && !type.startsWith('h')) last.lines.push(content);
    else blocks.push({ type, lines: [content] });
  }
  return (
    <div className="content">
      {blocks.filter((block) => block.type !== 'gap').map(({ type: Tag, lines }, i) =>
        Tag === 'ul' || Tag === 'ol'
          ? <Tag key={i}>{lines.map((line, n) => <li key={n}>{inline(line)}</li>)}</Tag>
          : <Tag key={i}>{inline(lines.join('\n'))}</Tag>
      )}
    </div>
  );
}
