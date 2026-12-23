// The card on paper: three pages as a PDF, the greeting, Chris and Becky, and Naji (tools/print.mjs makes it). Phones get their own
// share sheet, with Print and Save to Files in it. Everything else downloads it.
import { Printer } from "lucide-react";
import { useState } from "react";
import { count } from "./count";
import { device } from "./device";

const NAME = "Christmas card from Chris and Becky.pdf";

async function save() {
  const url = `${import.meta.env.BASE_URL}christmas-card.pdf`;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(String(answer.status));
  const file = new File([await answer.blob()], NAME, { type: "application/pdf" });
  if (device.touch && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // they closed the sheet
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = NAME;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export function SaveCard({ wide = false, hidden }: { wide?: boolean; hidden?: boolean }) {
  const [failed, setFailed] = useState(false);
  const press = () => {
    setFailed(false);
    count("card_saved");
    save().catch(() => setFailed(true));
  };
  return (
    <button className={wide ? "save wide" : "save"} hidden={hidden} onClick={press}>
      <Printer aria-hidden="true" />
      <span aria-live="polite">{failed ? "Didn’t work. Try again" : wide ? "Save Christmas card" : "Save card"}</span>
    </button>
  );
}
