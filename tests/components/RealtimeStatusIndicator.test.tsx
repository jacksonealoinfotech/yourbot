import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RealtimeStatusIndicator } from '@/components/common/RealtimeStatusIndicator';
import { useRealtimeStore } from '@/stores/realtime.store';

afterEach(() => {
  useRealtimeStore.getState().setStatus('idle');
});

describe('RealtimeStatusIndicator', () => {
  it('stays hidden until the socket is in use', () => {
    const { container } = render(<RealtimeStatusIndicator />);
    expect(container).toBeEmptyDOMElement();
  });

  it('announces the connection state as it changes', () => {
    render(<RealtimeStatusIndicator />);

    act(() => {
      useRealtimeStore.getState().setStatus('connected');
    });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Live');

    act(() => {
      useRealtimeStore.getState().setStatus('reconnecting');
    });
    expect(status).toHaveTextContent('Reconnecting');
  });
});
