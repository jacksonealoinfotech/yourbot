import { BookOpen, Code, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { Card } from '@/components/ui/Card';
import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { AddWebsiteForm } from '@/features/websites/components/AddWebsiteForm';

const STEPS = [
  { icon: BookOpen, title: 'We read your website', text: 'Your chatbot learns from your pages.' },
  {
    icon: MessageCircle,
    title: 'You try it and choose the look',
    text: 'Ask it questions, then set its color and welcome message.',
  },
  {
    icon: Code,
    title: 'You paste one piece of code',
    text: 'The chat appears on your website. No coding skills needed.',
  },
];

/** The first screen of a new account: add a website right here. */
export function WelcomeSetup({ firstName }: { firstName: string }) {
  const navigate = useNavigate();
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:pt-8">
      <div>
        <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.03em] text-[var(--color-text-primary)]">
          {firstName ? `Welcome, ${firstName}. ` : 'Welcome. '}
          Let&rsquo;s build your chatbot.
        </h1>
        <p className="mt-3 text-[15px] text-[var(--color-text-secondary)]">
          Enter your website address to start. It takes a few minutes.
        </p>
        <ol className="stagger mt-8 space-y-6">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-medium text-[var(--color-text-primary)]">{title}</p>
                <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Card title="Add your website">
        <AddWebsiteForm
          onCreated={({ website }) => {
            void navigate(websitePath(website.id, WEBSITE_TABS.INDEXING));
          }}
        />
      </Card>
    </div>
  );
}
