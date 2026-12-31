import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetStores } from '@/test/fixtures';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { useSyncTextSizeAttribute } from '@/platform/theme/useTheme';
import { TextSizePicker } from './TextSizePicker';

beforeEach(resetStores);

function Page() {
  useSyncTextSizeAttribute();
  return <TextSizePicker />;
}

describe('TextSizePicker', () => {
  it('starts on Normal and sets the size on <html> when a choice is tapped', async () => {
    render(<Page />);
    expect(screen.getByLabelText('Normal text')).toBeChecked();
    expect(document.documentElement.dataset.textSize).toBe('normal');

    await userEvent.click(screen.getByText('Bigger'));
    expect(screen.getByLabelText('Bigger text')).toBeChecked();
    expect(useSettingsStore.getState().settings.textSize).toBe('large');
    expect(document.documentElement.dataset.textSize).toBe('large');

    await userEvent.click(screen.getByText('Smaller'));
    expect(document.documentElement.dataset.textSize).toBe('small');
  });
});
