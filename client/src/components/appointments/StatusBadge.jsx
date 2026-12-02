import { Badge } from '../ui';
import { STATUS_META } from '../../utils/appointments';

export default function StatusBadge({ status }) {
  const meta = STATUS_META[status];
  return (
    <Badge tone={meta.tone}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </Badge>
  );
}
