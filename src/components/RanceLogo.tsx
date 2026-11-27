import ranceLogoImg from '../assets/images/rance_logo_emblem_1795804036901.jpg';

interface RanceLogoProps {
  variant?: 'compact' | 'header' | 'showcase';
  dark?: boolean;
}

export function RanceLogo({ variant = 'header', dark = false }: RanceLogoProps) {
  if (variant === 'showcase') {
    return (
      <div className="relative rounded-2xl bg-black border border-amber-500/35 p-3 shadow-2xl overflow-hidden">
        <img
          src={ranceLogoImg}
          alt="Rance — Learn, Build, Grow emblem"
          referrerPolicy="no-referrer"
          className="w-full h-auto max-w-[260px] mx-auto rounded-xl object-contain block"
        />
      </div>
    );
  }

  const sizeClass = variant === 'compact' ? 'w-9 h-9' : 'w-10 h-10';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`${sizeClass} rounded-lg bg-black border border-amber-500/40 overflow-hidden shrink-0 flex items-center justify-center shadow-sm`}
      >
        <img
          src={ranceLogoImg}
          alt="Rance logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-110"
        />
      </div>
      <div className="min-w-0">
        <span
          className={`font-display font-bold tracking-tight block leading-none truncate ${
            variant === 'compact' ? 'text-base' : 'text-lg'
          } ${dark ? 'text-white' : 'text-slate-950'}`}
        >
          Rance
        </span>
        <span
          className={`text-[10px] font-semibold tracking-[0.14em] uppercase block mt-0.5 truncate ${
            dark ? 'text-amber-300' : 'text-amber-700'
          }`}
        >
          Learn · Build · Grow
        </span>
      </div>
    </div>
  );
}
