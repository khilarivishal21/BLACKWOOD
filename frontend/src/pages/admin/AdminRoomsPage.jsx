import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import {
  createAdminRoom,
  deleteAdminRoom,
  getAdminRooms,
  updateAdminRoom,
} from '../../services/adminService';
import { extractErrorMessage, formatCurrency } from '../../utils/formatters';

const EMPTY_FORM = {
  roomNumber: '',
  title: '',
  category: 'DELUXE',
  description: '',
  pricePerNight: 350,
  capacity: 2,
  bedConfiguration: '1 King Bed',
  amenitiesText: 'High-Speed Wi-Fi, Rain Shower, Espresso Bar',
  imagesText:
    'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80',
  status: 'AVAILABLE',
};

export default function AdminRoomsPage() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [editingRoom, setEditingRoom] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const items = await getAdminRooms();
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

  const openCreate = () => {
    setEditingRoom(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (room) => {
    setEditingRoom(room);
    setForm({
      roomNumber: room.roomNumber,
      title: room.title,
      category: room.category,
      description: room.description,
      pricePerNight: room.pricePerNight,
      capacity: room.capacity,
      bedConfiguration: room.bedConfiguration || '1 King Bed',
      amenitiesText: (room.amenities || []).join(', '),
      imagesText: (room.images || []).join(', '),
      status: room.status,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      roomNumber: form.roomNumber,
      title: form.title,
      category: form.category,
      description: form.description,
      pricePerNight: Number(form.pricePerNight),
      capacity: Number(form.capacity),
      bedConfiguration: form.bedConfiguration,
      amenities: form.amenitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      images: form.imagesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      status: form.status,
    };

    try {
      if (editingRoom) {
        const updated = await updateAdminRoom(editingRoom.id, payload);
        setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        setToast({ message: `Room ${updated.roomNumber} updated.`, type: 'success' });
      } else {
        const created = await createAdminRoom(payload);
        setRooms((prev) => [...prev, created]);
        setToast({ message: `Room ${created.roomNumber} created.`, type: 'success' });
      }
      setShowForm(false);
      await loadRooms();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAdminRoom(deleteTarget.id);
      setToast({ message: `Room ${deleteTarget.roomNumber} deleted.`, type: 'success' });
      setDeleteTarget(null);
      await loadRooms();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Inventory &amp; Rates</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
            Room Management (Deluxe &amp; Premium)
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-5 py-3 rounded-xl cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Room
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#18181B] border border-[#C6A463]/35 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <input
            type="text"
            placeholder="Room Number (e.g. 402)"
            value={form.roomNumber}
            onChange={(e) => setForm((p) => ({ ...p, roomNumber: e.target.value }))}
            required
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="text"
            placeholder="Title (e.g. Deluxe Courtyard Room)"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            required
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <select
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          >
            <option value="DELUXE">DELUXE</option>
            <option value="PREMIUM">PREMIUM</option>
          </select>
          <select
            value={form.status}
            onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          >
            <option value="AVAILABLE">AVAILABLE</option>
            <option value="OCCUPIED">OCCUPIED</option>
            <option value="CLEANING">CLEANING</option>
            <option value="MAINTENANCE">MAINTENANCE</option>
          </select>
          <input
            type="number"
            min={1}
            placeholder="Price Per Night (USD)"
            value={form.pricePerNight}
            onChange={(e) => setForm((p) => ({ ...p, pricePerNight: e.target.value }))}
            required
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="number"
            min={1}
            max={12}
            placeholder="Capacity"
            value={form.capacity}
            onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
            required
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <textarea
            rows={2}
            placeholder="Room description (min 10 chars)"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            required
            className="md:col-span-2 bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="text"
            placeholder="Amenities (comma separated)"
            value={form.amenitiesText}
            onChange={(e) => setForm((p) => ({ ...p, amenitiesText: e.target.value }))}
            className="md:col-span-2 bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="text"
            placeholder="Image HTTPS URLs (comma separated)"
            value={form.imagesText}
            onChange={(e) => setForm((p) => ({ ...p, imagesText: e.target.value }))}
            className="md:col-span-2 bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <div className="md:col-span-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs uppercase tracking-wider border border-white/15 rounded-xl text-[#D6D1C7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs uppercase tracking-wider bg-[#C6A463] text-[#0F0F10] font-semibold rounded-xl cursor-pointer"
            >
              {editingRoom ? 'Save Changes' : 'Create Room'}
            </button>
          </div>
        </form>
      )}

      {error && <ErrorBanner message={error} onRetry={loadRooms} />}

      {loading ? (
        <LoadingSpinner label="Loading Rooms" />
      ) : rooms.length === 0 ? (
        <EmptyState title="No rooms configured" description="Add your first Deluxe or Premium room." />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Room #</th>
                <th className="p-4">Title</th>
                <th className="p-4">Category</th>
                <th className="p-4">Rate</th>
                <th className="p-4">Capacity</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rooms.map((room) => (
                <tr key={room.id}>
                  <td className="p-4 font-medium text-[#F8F6F2]">{room.roomNumber}</td>
                  <td className="p-4 text-[#F8F6F2]">{room.title}</td>
                  <td className="p-4 text-[#C6A463]">{room.category}</td>
                  <td className="p-4 text-[#F8F6F2]">
                    {formatCurrency(room.pricePerNight, room.currency)}
                  </td>
                  <td className="p-4 text-[#D6D1C7]">{room.capacity} Guests</td>
                  <td className="p-4">
                    <StatusBadge status={room.status} />
                  </td>
                  <td className="p-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(room)}
                        className="p-2 rounded-lg border border-white/15 hover:border-[#C6A463] text-[#D6D1C7] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(room)}
                        className="p-2 rounded-lg border border-red-500/30 hover:bg-red-500/15 text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Room"
        message={`Soft-delete Room ${deleteTarget?.roomNumber}? Active bookings will block deletion.`}
        confirmLabel="Delete Room"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
