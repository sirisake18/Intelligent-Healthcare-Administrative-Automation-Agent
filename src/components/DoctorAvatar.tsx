import { useState } from 'react';
import { Doctor } from '../types/healthcare';

interface DoctorAvatarProps {
  doctor: Pick<Doctor, 'name' | 'avatarUrl' | 'initials'>;
  size?: 'sm' | 'md' | 'lg';
}

export function DoctorAvatar({ doctor, size = 'md' }: DoctorAvatarProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-12 w-12 text-sm'
        : 'h-10 w-10 text-xs';

  if (doctor.avatarUrl && !failed) {
    return (
      <img
        src={doctor.avatarUrl}
        alt={doctor.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} shrink-0 rounded-full object-cover object-top border border-slate-200 bg-slate-100`}
      />
    );
  }

  return (
    <div
      className={`${dims} flex shrink-0 items-center justify-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] font-semibold text-[#0B63CE]`}
      aria-label={doctor.name}
    >
      {doctor.initials}
    </div>
  );
}
