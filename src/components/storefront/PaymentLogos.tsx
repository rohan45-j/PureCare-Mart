"use client";

/* Simple right-arrow used inside primary action buttons.
   Always give it an explicit size class so it never stretches. */
export function ArrowRightLogo({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M5 12h14M12 5l5 7-5 7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Cash on Delivery illustration: hand offering green cash note above a hand
 * holding a parcel box, on transparent background.
 */
export function CodBrandLogo() {
  return (
    <svg
      viewBox="0 0 48 44"
      className="h-9 w-11 shrink-0 md:h-8 md:w-10 xl:h-9 xl:w-11"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Top hand + green banknote */}
      <rect
        x="10"
        y="6"
        width="20"
        height="11"
        rx="1.8"
        fill="#16A34A"
        stroke="#0F172A"
        strokeWidth="1.8"
      />
      <circle cx="20" cy="11.5" r="2.6" fill="#86EFAC" />
      <path
        d="M30 8.5h6.5a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2h-6.8l-3.4 2.4a1.6 1.6 0 0 1-2.2-.3l-.3-.4a1.6 1.6 0 0 1 .4-2.1l3.6-2.5H30"
        fill="#F4C794"
        stroke="#0F172A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M40 7.5v10.5"
        stroke="#0F172A"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Parcel box */}
      <rect
        x="14"
        y="22"
        width="16"
        height="12"
        rx="1.8"
        fill="#F59E0B"
        stroke="#0F172A"
        strokeWidth="1.8"
      />
      <path
        d="M20.2 22v5.5h3.6V22"
        fill="#FEF3C7"
        stroke="#0F172A"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* Bottom hand supporting parcel box */}
      <path
        d="M8 29.5h4.5l4 4.5h15.2a2 2 0 0 1 0 4H14.5L9.5 34H8"
        fill="#F4C794"
        stroke="#0F172A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 28v9.5"
        stroke="#0F172A"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Clean Bangla bKash wordmark + origami bird on transparent background.
 */
export function BkashBrandLogo() {
  return (
    <img
      src="/payments/bkash.svg"
      alt="bKash"
      className="h-7 w-auto shrink-0 object-contain select-none sm:h-8 md:h-6 xl:h-7"
    />
  );
}

/**
 * Multi-card & MFS overlapping circular badge cluster for SSL Payment Gateway
 * (VISA, Mastercard, EBL SKY, Rocket MFS, 9+).
 */
export function SslcommerzBrandLogo() {
  return (
    <div
      className="flex shrink-0 items-center -space-x-1.5"
      aria-hidden="true"
    >
      {/* VISA */}
      <span className="grid h-7 w-7 place-items-center rounded-full bg-[#EAF1FF] ring-2 ring-white sm:h-8 sm:w-8 md:h-6 md:w-6 xl:h-7 xl:w-7">
        <span className="text-[7.5px] font-black italic tracking-tighter text-[#1434CB] sm:text-[8.5px] md:text-[6.5px] xl:text-[7.5px]">
          VISA
        </span>
      </span>

      {/* Mastercard */}
      <span className="flex h-7 w-7 flex-col items-center justify-center rounded-full bg-[#FFF0EC] ring-2 ring-white sm:h-8 sm:w-8 md:h-6 md:w-6 xl:h-7 xl:w-7">
        <span className="flex items-center">
          <span className="h-2.5 w-2.5 rounded-full bg-[#EB001B] sm:h-3 sm:w-3 md:h-2 md:w-2 xl:h-2.5 xl:w-2.5" />
          <span className="-ml-1 h-2.5 w-2.5 rounded-full bg-[#F79E1B]/90 sm:h-3 sm:w-3 md:h-2 md:w-2 xl:h-2.5 xl:w-2.5" />
        </span>
        <span className="mt-[1px] text-[4.5px] font-bold leading-none text-slate-700 md:hidden xl:block">
          mastercard
        </span>
      </span>

      {/* EBL SKY */}
      <span className="grid h-7 w-7 place-items-center rounded-full bg-[#FEF7D6] ring-2 ring-white sm:h-8 sm:w-8 md:h-6 md:w-6 xl:h-7 xl:w-7">
        <span className="rounded-[2px] bg-[#EAB308] px-1 py-[1px] text-center text-[5px] font-black leading-[1.05] text-white sm:text-[5.5px] md:text-[4.5px] xl:text-[5px]">
          EBL
          <br />
          SKY
        </span>
      </span>

      {/* Rocket / MFS */}
      <span className="grid h-7 w-7 place-items-center rounded-full bg-[#F4E8FA] ring-2 ring-white sm:h-8 sm:w-8 md:h-6 md:w-6 xl:h-7 xl:w-7">
        <span className="grid h-4 w-4 place-items-center rounded-[3px] bg-[#8C3494] text-[6px] font-extrabold text-white sm:h-[18px] sm:w-[18px] md:h-3.5 md:w-3.5 md:text-[5px] xl:h-4 xl:w-4 xl:text-[5.5px]">
          রকেট
        </span>
      </span>

      {/* 9+ */}
      <span className="grid h-7 w-7 place-items-center rounded-full bg-[#E9ECEF] text-[10px] font-semibold text-slate-700 ring-2 ring-white sm:h-8 sm:w-8 sm:text-[11px] md:h-6 md:w-6 md:text-[9px] xl:h-7 xl:w-7 xl:text-[10px]">
        9+
      </span>
    </div>
  );
}
