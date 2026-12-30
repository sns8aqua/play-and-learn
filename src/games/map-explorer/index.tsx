import type { GameModule } from '@/core/types';
import { engine, type MapAction, type MapState } from './engine';
import { MapExplorerView } from './MapExplorerView';

export const mapExplorerModule: GameModule<MapState, MapAction> = {
  ...engine,
  Component: MapExplorerView,
};

export default mapExplorerModule;
