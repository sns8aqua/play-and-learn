import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppLayout } from '@/platform/AppLayout';
import { PwaStatus } from './PwaStatus';

const sw = vi.hoisted(() => ({
  needRefresh: false,
  offlineReady: false,
  update: vi.fn(),
  setOfflineReady: vi.fn(),
}));
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [sw.needRefresh, vi.fn()],
    offlineReady: [sw.offlineReady, sw.setOfflineReady],
    updateServiceWorker: sw.update,
  }),
}));

beforeEach(() => {
  sw.needRefresh = false;
  sw.offlineReady = false;
  sw.update.mockReset();
  sw.setOfflineReady.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe('PwaStatus', () => {
  it('shows nothing while online and up to date', () => {
    render(<PwaStatus />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows an offline banner when the connection drops and hides it when it returns', () => {
    render(<PwaStatus />);
    act(() => window.dispatchEvent(new Event('offline')));
    expect(screen.getByRole('status')).toHaveTextContent(/You are offline/);
    act(() => window.dispatchEvent(new Event('online')));
    expect(screen.queryByText(/You are offline/)).toBeNull();
  });

  it('waits for the family to tap Update before activating a new version', async () => {
    sw.needRefresh = true;
    render(<PwaStatus />);
    expect(sw.update).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Update' }));
    expect(sw.update).toHaveBeenCalledWith(true);
  });

  it('tells the family when the app is ready to work offline, and can be dismissed', async () => {
    sw.offlineReady = true;
    render(<PwaStatus />);
    expect(screen.getByRole('status')).toHaveTextContent(/Ready to play offline/);
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss offline notice' }));
    expect(sw.setOfflineReady).toHaveBeenCalledWith(false);
  });
});

describe('AppLayout error recovery', () => {
  it('clears a crashed page when the family navigates elsewhere', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Boom = () => {
      throw new Error('boom');
    };
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Boom />} />
            <Route path="/settings" element={<p>Settings page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Oops, something went wrong')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('link', { name: 'Settings' })[0]!);
    expect(await screen.findByText('Settings page')).toBeInTheDocument();
  });
});
