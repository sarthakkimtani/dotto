export type Led = "off" | "ready" | "busy";

export const PrinterSlot = ({ led }: { led: Led }) => {
  return (
    <div className="relative z-10 h-5.5 w-98 rounded-full bg-[linear-gradient(#3a3a3e,#151517)] shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.25),0_12px_24px_-12px_rgb(0_0_0/0.6)]">
      <div className="absolute inset-x-6 top-2.25 h-1 rounded-full bg-black shadow-[inset_0_1px_1.5px_rgb(0_0_0),0_1px_0_rgb(255_255_255/0.07)]" />
      <span
        data-led={led}
        aria-hidden
        className="absolute top-1/2 right-2.25 size-1.25 -translate-y-1/2 rounded-full bg-white/15 transition-[background-color,box-shadow] duration-500 data-[led=busy]:animate-[led-breathe_1.4s_ease-in-out_infinite] data-[led=busy]:bg-[#ff8a5c] data-[led=busy]:shadow-[0_0_6px_1px_#ff8a5c] data-[led=ready]:bg-[#ff8a5c] data-[led=ready]:shadow-[0_0_6px_1px_rgb(255_138_92/0.7)]"
      />
    </div>
  );
};
