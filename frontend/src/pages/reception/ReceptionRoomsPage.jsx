import { useCallback, useEffect, useState } from 'react';
import { BedDouble } from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import {
  getOperationalRooms,
  updateOperationalRoomStatus,
} from '../../services/receptionService';
import { extractErrorMessage, formatCurrency } from '../../utils/formatters';

const STATUS_OPTIONS = ['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'];

export default function ReceptionRoomsPage() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [pendingUpdate, setPendingUpdate] = useState(null);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const items = await getOperationalRooms();
      setRooms(items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const confirmStatusChange = async () => {
    if (!pendingUpdate) return;
    try {
      await updateOperationalRoomStatus(pendingUpdate.roomId, pendingUpdate.status);
      setToast({
        message: `Room ${pendingUpdate.roomNumber} marked ${pendingUpdate.status}.`,
        type: 'success',
      });
      setPendingUpdate(null);
      await loadRooms();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
      setPendingUpdate(null);
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Housekeeping &amp; Desk</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">Operational Room Status</h1>
        <p className="text-xs text-[#D6D1C7]/75 mt-1">
          Update operational room status (Available, Occupied, Cleaning, Maintenance). Room
          pricing and inventory are managed by Admin.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadRooms} />}

      {loading ? (
        <LoadingSpinner label="Loading Rooms" />
      ) : rooms.length === 0 ? (
        <EmptyState title="No rooms configured" description="Ask an Admin to add Deluxe or Premium rooms." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="bg-[#18181B] border border-white/10 rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#C6A463]">
                    <BedDouble className="w-3.5 h-3.5" />
                    Room {room.roomNumber} · {room.category}
                  </span>
                  <h3 className="text-xl font-serif-display text-[#F8F6F2] mt-1">{room.title}</h3>
                </div>
                <StatusBadge status={room.status} />
              </div>

              <div className="text-xs text-[#D6D1C7]/80 flex justify-between border-t border-white/10 pt-3">
                <span>Capacity: {room.capacity} Guests</span>
                <span>{formatCurrency(room.pricePerNight, room.currency)} / night</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {STATUS_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={room.status === st}
                    onClick={() =>
                      setPendingUpdate({ roomId: room.id, roomNumber: room.roomNumber, status: st })
                    }
                    className={`py-2 rounded-xl text-[10px] uppercase tracking-wider border transition-colors cursor-pointer ${
                      room.status === st
                        ? 'bg-[#C6A463] text-[#0F0F10] border-[#C6A463] font-semibold cursor-default'
                        : 'border-white/15 text-[#D6D1C7] hover:border-[#C6A463]/50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingUpdate)}
        title="Update Room Status"
        message={`Change Room ${pendingUpdate?.roomNumber} operational status to ${pendingUpdate?.status}?`}
        confirmLabel="Update Status"
        onConfirm={confirmStatusChange}
        onCancel={() => setPendingUpdate(null)}
      />
    </div>
  );
}
