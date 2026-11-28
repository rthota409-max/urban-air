import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../common/ErrorBoundary';

let simulateCrash = false;

function ThrowingChild() {
  if (simulateCrash) {
    throw new Error('Simulated render crash');
  }
  return <p>Healthy child content</p>;
}

describe('ErrorBoundary', () => {
  it('renders children normally when no error occurs', () => {
    simulateCrash = false;
    render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    );
    expect(screen.getByText('Healthy child content')).toBeInTheDocument();
  });

  it('catches render errors and recovers when Try again is clicked', async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    simulateCrash = true;
    render(
      <ErrorBoundary fallbackTitle="Custom fallback">
        <ThrowingChild />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Custom fallback')).toBeInTheDocument();
    expect(screen.getByText('Simulated render crash')).toBeInTheDocument();

    simulateCrash = false;
    await user.click(screen.getByRole('button', { name: /Try again/i }));
    expect(screen.getByText('Healthy child content')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
