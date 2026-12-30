import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { FESTIVALS, GODS, MANTRAS } from '@/learn/spirituality/content';
import { FestivalPage } from './FestivalPage';
import { FestivalsPage } from './FestivalsPage';
import { GodPage } from './GodPage';
import { GodsPage } from './GodsPage';
import { MantrasPage } from './MantrasPage';

const at = (path: string, ui: React.ReactNode, route: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={route} element={ui} />
        <Route path="*" element={<p>redirected</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('spirituality pages', () => {
  it('lists every god and filters by tradition', async () => {
    at('/g', <GodsPage />, '/g');
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(GODS.length);
    await userEvent.click(screen.getByRole('button', { name: 'Tamil' }));
    expect(screen.getByRole('heading', { name: 'Murugan' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Brahma' })).not.toBeInTheDocument();
  });

  it('shows a god with story and mantra, and redirects unknown ids', () => {
    at('/g/murugan', <GodPage />, '/g/:godId');
    expect(screen.getByRole('heading', { name: 'The story' })).toBeInTheDocument();
    expect(screen.getByText('Om Saravana Bhava')).toBeInTheDocument();
    at('/g/nobody', <GodPage />, '/g/:godId');
    expect(screen.getByText('redirected')).toBeInTheDocument();
  });

  it('lists all mantras', () => {
    at('/m', <MantrasPage />, '/m');
    expect(screen.getAllByText(/^Meaning:/)).toHaveLength(MANTRAS.length);
  });

  it('lists festivals, filters by faith and opens one', async () => {
    at('/f', <FestivalsPage />, '/f');
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(FESTIVALS.length);
    await userEvent.click(screen.getByRole('button', { name: 'Sikh' }));
    expect(screen.queryByRole('heading', { name: 'Holi' })).not.toBeInTheDocument();
    at('/f/pongal', <FestivalPage />, '/f/:festivalId');
    expect(screen.getByRole('heading', { name: 'How people celebrate' })).toBeInTheDocument();
  });
});
