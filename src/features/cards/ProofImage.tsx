import { formatDistanceToNow } from "date-fns";
import { useRef, useState, type ReactNode } from "react";
import type { FilePin } from "../../types";
import { fileUrl } from "./CardFiles";

type Draft = { x: number; y: number };

/**
 * An image with numbered comment pins. With `onPin`, a click on the image
 * drops a pin and opens a short form for the comment (client portal);
 * without it the pins are read-only (team view).
 */
export function ProofImage({
  file,
  pins,
  onPin,
  renderForm,
}: {
  file: { id: string; name: string; url: string; clientUploader?: string | null };
  pins: FilePin[];
  onPin?: boolean;
  /** The comment form for a new pin; call `done()` once it's sent. */
  renderForm?: (draft: Draft, done: () => void) => ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [active, setActive] = useState<string | null>(null);

  const place = (clientX: number, clientY: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    setDraft({
      x: clamp((clientX - box.left) / box.width),
      y: clamp((clientY - box.top) / box.height),
    });
    setActive(null);
  };

  return (
    <figure className="proof">
      <div
        ref={frame}
        className={`proof-frame ${onPin ? "is-pinnable" : ""}`}
        onClick={(event) => {
          if (!onPin) return;
          if ((event.target as HTMLElement).closest(".proof-pin")) return;
          place(event.clientX, event.clientY);
        }}
      >
        <img src={fileUrl(file.url)} alt={file.name} draggable={false} />
        {pins.map((pin) => (
          <button
            key={pin.id}
            type="button"
            className={`proof-pin ${active === pin.id ? "is-active" : ""}`}
            style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
            aria-label={`Comment ${pin.number}: ${pin.message}`}
            onClick={() => setActive(active === pin.id ? null : pin.id)}
          >
            {pin.number}
          </button>
        ))}
        {draft && (
          <span
            className="proof-pin is-draft"
            style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
            aria-hidden
          >
            {pins.length + 1}
          </span>
        )}
      </div>
      <figcaption className="proof-caption">
        <a href={fileUrl(file.url)} target="_blank" rel="noreferrer">
          {file.name}
        </a>
        {file.clientUploader && <span>Sent by {file.clientUploader}</span>}
        {onPin && !draft && <span>Tap the image to comment on a spot</span>}
      </figcaption>
      {draft && renderForm && (
        <div className="proof-form">{renderForm(draft, () => setDraft(null))}</div>
      )}
      {draft && onPin && (
        <button
          type="button"
          className="proof-cancel"
          onClick={() => setDraft(null)}
        >
          Cancel pin
        </button>
      )}
      {pins.length > 0 && (
        <ol className="proof-notes">
          {pins.map((pin) => (
            <li
              key={pin.id}
              className={active === pin.id ? "is-active" : ""}
              onMouseEnter={() => setActive(pin.id)}
              onMouseLeave={() => setActive(null)}
            >
              <span className="proof-num">{pin.number}</span>
              <div>
                <p>{pin.message}</p>
                <small>
                  {pin.authorName} ·{" "}
                  {formatDistanceToNow(new Date(pin.createdAt))} ago
                </small>
              </div>
            </li>
          ))}
        </ol>
      )}
    </figure>
  );
}

export const isProofImage = (type: string) =>
  /^image\/(png|jpe?g|gif|webp|avif|svg\+xml)$/.test(type);
