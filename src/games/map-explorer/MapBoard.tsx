import { useEffect } from 'react';
import { LocateFixed, Maximize, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/Button';
import type { Continent } from '@/games/content/schema';
import type { MapCountry } from './data/countries';
import { MAX_ZOOM, MIN_ZOOM } from './mapView';
import { useMapView } from './useMapView';
import { WorldMap } from './WorldMap';

interface Props {
  hint: Continent | null;
  /** Set once answered: the right country (and the wrong pick) are marked. */
  target: MapCountry | null;
  pick: MapCountry | null;
  open: boolean;
  onPick: (code: string) => void;
}

/** Map plus pan/zoom controls. Remounted for every question, so each starts zoomed out. */
export function MapBoard({ hint, target, pick, open, onPick }: Props) {
  const { ref, view, unitsPerPx, zoomIn, zoomOut, reset, showBox, wasDrag, handlers } =
    useMapView();
  // Wrong answers zoom straight to the right country so the reveal is visible on a phone.
  useEffect(() => {
    if (target && pick && target.id !== pick.id) showBox(target.shape.box);
  }, [target, pick, showBox]);
  return (
    <div className="flex flex-col gap-2">
      <div
        ref={ref}
        tabIndex={0}
        role="group"
        aria-label="World map. Arrow keys move the map, plus and minus zoom, 0 shows the whole world."
        aria-roledescription="map"
        data-zoom={view.zoom.toFixed(2)}
        className="relative aspect-[2/1] w-full touch-none overflow-hidden rounded-2xl bg-sky-100 ring-2 ring-sky-300 focus-visible:outline-4 focus-visible:outline-brand-600 sm:aspect-[12/5]"
        {...handlers}
      >
        <WorldMap
          view={view}
          unitsPerPx={unitsPerPx}
          hint={hint}
          target={target}
          pick={pick}
          open={open}
          onPick={onPick}
          wasDrag={wasDrag}
        />
      </div>
      <div role="group" aria-label="Map controls" className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={zoomIn}
          disabled={view.zoom >= MAX_ZOOM}
          aria-label="Zoom in"
        >
          <ZoomIn aria-hidden /> Zoom in
        </Button>
        <Button
          variant="secondary"
          onClick={zoomOut}
          disabled={view.zoom <= MIN_ZOOM}
          aria-label="Zoom out"
        >
          <ZoomOut aria-hidden /> Zoom out
        </Button>
        <Button variant="secondary" onClick={reset} aria-label="Whole world">
          <Maximize aria-hidden /> Whole world
        </Button>
        {target && (
          <Button onClick={() => showBox(target.shape.box)}>
            <LocateFixed aria-hidden /> Show on the map
          </Button>
        )}
      </div>
    </div>
  );
}
