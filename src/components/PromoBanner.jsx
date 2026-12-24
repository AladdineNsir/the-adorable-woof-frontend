import { useEffect, useState } from "react";

const formatTunisTime = () =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Tunis",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date());

export default function PromoBanner() {
  const [tunisTime, setTunisTime] = useState(formatTunisTime);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setTunisTime(formatTunisTime());
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, []);

  const message = "Livraison gratuite à partir de 100 DT";

  return (
    <div
      role="note"
      aria-label={message}
      className="flex h-11 w-full items-center bg-velora-dark text-white/90"
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        <div className="promo-marquee-track flex w-max items-center whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.12em] sm:text-[11px]">
          {Array.from({ length: 5 }, (_, index) => (
            <span
              key={index}
              className="promo-marquee-copy shrink-0 px-8"
              aria-hidden={index > 0}
            >
              Livraison gratuite à partir de <span className="text-velora-gold">100 DT</span>
            </span>
          ))}
        </div>
      </div>
      <div className="flex h-full w-[108px] shrink-0 items-center justify-center border-l border-white/15 text-[11px] font-medium tracking-[0.12em] sm:w-[120px] sm:text-xs">
        <time aria-label="Heure de Tunis">{tunisTime}</time>
      </div>
    </div>
  );
}