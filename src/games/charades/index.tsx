import type { GameModule } from '@/core/types';
import { CharadesView } from './CharadesView';
import { engine, type CharadesAction, type CharadesState } from './engine';

export const charadesModule: GameModule<CharadesState, CharadesAction> = {
  ...engine,
  Component: CharadesView,
};

export default charadesModule;
