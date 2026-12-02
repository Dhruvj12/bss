import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, X } from 'lucide-react';
import { fmtDate } from '@/utils';

interface RecentItem {
  id: string;
  type: string;
  label: string;
  path: string;
  timestamp: string;
}

const STORAGE_KEY = 'bss-recent-items';
const MAX_ITEMS = 20;

export function getRecentItems(): RecentItem[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch { return []; }
}

export function addRecentItem(item: Omit<RecentItem, 'timestamp'>) {
  const items = getRecentItems().filter((i) => i.id !== item.id);
  items.unshift({ ...item, timestamp: new Date().toISOString() });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
}

export function clearRecentItems() {
  localStorage.removeItem(STORAGE_KEY);
}

export function RecentItemsList() {
  const [items, setItems] = useState<RecentItem[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    setItems(getRecentItems());
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="card-bold p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-muted-foreground" />
          <h4 className="text-[13px] font-bold">Recent Items</h4>
        </div>
        <button onClick={() => { clearRecentItems(); setItems([]); }} className="text-[10px] text-muted-foreground hover:text-bss-red transition">Clear</button>
      </div>
      <div className="space-y-0.5">
        {items.slice(0, 8).map((item) => (
          <button
            key={item.id + item.timestamp}
            onClick={() => navigate(item.path)}
            className="flex items-center justify-between w-full px-2 py-1.5 rounded hover:bg-muted/50 transition text-left"
          >
            <div>
              <div className="text-xs font-medium">{item.label}</div>
              <div className="text-[9px] text-muted-foreground capitalize">{item.type}</div>
            </div>
            <span className="text-[9px] text-muted-foreground">{fmtDate(item.timestamp)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
