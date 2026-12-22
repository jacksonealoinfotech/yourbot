import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { JobErrors } from '@/features/websites/components/JobErrors';

import { mockJob } from '../mocks/websites.fixtures';

describe('JobErrors', () => {
  it('renders nothing for a job without errors', () => {
    const { container } = render(<JobErrors job={mockJob()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the job error and each page error as plain text', () => {
    render(
      <JobErrors
        job={mockJob({
          status: 'FAILED',
          error_message: 'The site refused the crawler.',
          error_details: [
            {
              url: 'https://example.com/a',
              stage: 'crawl',
              error: 'HTTP 403',
              at: '2026-12-21T10:00:00Z',
            },
            {
              url: 'https://example.com/<b>b</b>',
              stage: 'parse',
              error: '<img src=x onerror=alert(1)>',
            },
            { error: { code: 'TIMEOUT', seconds: 20 } },
          ],
        })}
      />,
    );

    expect(screen.getByText('The site refused the crawler.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Page errors (3)' })).toBeInTheDocument();
    expect(screen.getByText('HTTP 403')).toBeInTheDocument();
    expect(screen.getByText('https://example.com/<b>b</b>')).toBeInTheDocument();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByText('Unknown page')).toBeInTheDocument();
  });

  it('caps a long list', () => {
    render(
      <JobErrors
        job={mockJob({
          error_details: Array.from({ length: 60 }, (_, index) => ({
            url: `https://example.com/${String(index)}`,
            error: 'HTTP 500',
          })),
        })}
      />,
    );
    expect(screen.getAllByText('HTTP 500')).toHaveLength(50);
    expect(screen.getByText('Showing the first 50 of 60 errors.')).toBeInTheDocument();
  });
});
