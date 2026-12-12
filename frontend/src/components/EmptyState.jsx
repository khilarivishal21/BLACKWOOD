import { Compass } from 'lucide-react';

export default function EmptyState({ title, description, action }) {
  return (
    <div className="bg-[#18181B] border border-white/10 rounded-2xl p-10 text-center max-w-lg mx-auto my-8">
      <div className="w-12 h-12 rounded-full bg-[#C6A463]/15 border border-[#C6A463]/30 flex items-center justify-center mx-auto mb-4">
        <Compass className="w-6 h-6 text-[#C6A463]" />
      </div>
      <h3 className="text-xl font-medium text-[#F8F6F2] font-serif-display mb-2">{title}</h3>
      <p className="text-sm text-[#D6D1C7]/80 mb-6">{description}</p>
      {action}
    </div>
  );
}
