import ImageExport from './ui/ImageExport';
import { generateWeeklyShareCard, type WeeklyShareCardData } from '../utils/weeklyShareCard';

export interface WeeklyShareCardModalProps {
  open: boolean;
  data: WeeklyShareCardData | null;
  onClose: () => void;
}
export default function WeeklyShareCardModal({ open, data, onClose }: WeeklyShareCardModalProps) {
  return open && data ? (
    <ImageExport data={data} filename="周报四种写法" render={generateWeeklyShareCard} onClose={onClose} />
  ) : null;
}
