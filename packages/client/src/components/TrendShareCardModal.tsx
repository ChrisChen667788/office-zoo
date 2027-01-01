import ImageExport from './ui/ImageExport';
import { generateTrendShareCard, type TrendShareCardData } from '../utils/trendShareCard';
export interface TrendShareCardModalProps {
  open: boolean;
  data: TrendShareCardData | null;
  onClose: () => void;
}
export default function TrendShareCardModal({ open, data, onClose }: TrendShareCardModalProps) {
  return open && data ? (
    <ImageExport data={data} filename="周报偏好曲线" render={generateTrendShareCard} onClose={onClose} />
  ) : null;
}
