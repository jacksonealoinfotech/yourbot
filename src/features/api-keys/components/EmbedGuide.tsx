import { Card } from '@/components/ui/Card';
import { DEFAULT_WIDGET_COLOR } from '@/features/api-keys/utils/api-key.utils';

const ATTRIBUTES: { name: string; description: string; example: string }[] = [
  {
    name: 'data-title',
    description: "Heading of the chat window. Defaults to your website's name.",
    example: 'data-title="Ask us anything"',
  },
  {
    name: 'data-color',
    description: `Accent colour as a hex code. Defaults to ${DEFAULT_WIDGET_COLOR}.`,
    example: 'data-color="#0f766e"',
  },
  {
    name: 'data-position',
    description: 'Corner of the chat button: right (default) or left.',
    example: 'data-position="left"',
  },
];

/** How to install the widget with the snippet from a new or rotated key. */
export function EmbedGuide() {
  return (
    <Card title="Install the chatbot on your website">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-[var(--color-text-secondary)]">
        <li>
          Create an API key. Copy the embed snippet from the window that opens: it is shown only
          once.
        </li>
        <li>
          Paste the snippet just before the closing <code>&lt;/body&gt;</code> tag of every page
          that should show the chatbot (or in your site builder&apos;s &ldquo;custom code&rdquo;
          footer setting).
        </li>
        <li>
          Publish your site. A chat button appears in the corner and answers from your indexed pages
          only.
        </li>
      </ol>

      <h3 className="mb-2 mt-5 text-sm font-semibold text-[var(--color-text-primary)]">
        Optional attributes
      </h3>
      <p className="mb-3 text-sm text-[var(--color-text-secondary)]">
        Add these to the <code>&lt;script&gt;</code> tag, next to <code>data-api-key</code>.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-[var(--color-text-muted)]">
            <tr>
              <th scope="col" className="pb-2 pr-4 font-medium">
                Attribute
              </th>
              <th scope="col" className="pb-2 pr-4 font-medium">
                What it does
              </th>
              <th scope="col" className="pb-2 font-medium">
                Example
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {ATTRIBUTES.map((attribute) => (
              <tr key={attribute.name}>
                <td className="py-2 pr-4 font-mono text-xs">{attribute.name}</td>
                <td className="py-2 pr-4 text-[var(--color-text-secondary)]">
                  {attribute.description}
                </td>
                <td className="py-2 font-mono text-xs">{attribute.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-[var(--color-text-muted)]">
        Lost a key? Rotate it to get a new one; the old key stops working immediately. Limiting a
        key to your own websites stops others from using it on theirs.
      </p>
    </Card>
  );
}
