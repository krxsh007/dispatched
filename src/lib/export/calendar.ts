import { createEvent, type EventAttributes } from "ics";
import type { PeakSlot, PlatformKey } from "@/types/dispatched";

export function downloadPeakSlotIcs(input: {
  slot: PeakSlot;
  platform: PlatformKey;
  title?: string;
  description?: string;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const date = new Date(input.slot.nextDateIso);
    const event: EventAttributes = {
      start: [
        date.getFullYear(),
        date.getMonth() + 1,
        date.getDate(),
        date.getHours(),
        date.getMinutes(),
      ],
      duration: { minutes: 30 },
      title: input.title || `Post on ${input.platform.toUpperCase()} (Dispatched)`,
      description:
        input.description ||
        `Recommended peak slot (${input.slot.label}) from Dispatched Timing Engine.`,
      status: "CONFIRMED",
    };

    createEvent(event, (error, value) => {
      if (error || !value) {
        reject(error || new Error("Could not generate calendar file."));
        return;
      }
      const blob = new Blob([value], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `dispatched-${input.platform}-${input.slot.dayLabel.toLowerCase()}.ics`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve();
    });
  });
}
