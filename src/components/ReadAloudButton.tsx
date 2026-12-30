import { Volume2 } from 'lucide-react';
import { Button } from './Button';

/** Speaker button for non-readers. Render only when read-aloud is available. */
export function ReadAloudButton({
  onRead,
  label = 'Read aloud',
}: {
  onRead: () => void;
  label?: string;
}) {
  return (
    <Button variant="secondary" silent aria-label={label} onClick={onRead} className="self-start">
      <Volume2 aria-hidden /> Listen
    </Button>
  );
}
