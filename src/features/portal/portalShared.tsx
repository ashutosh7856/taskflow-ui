import { TextField } from "@mui/material";
import axios from "axios";
import { useState } from "react";

export const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000",
  headers: { "Content-Type": "application/json" },
});

// The portal is the agency's page, not Danto's: its own typeface, loaded only
// when a client opens a portal.
if (
  typeof document !== "undefined" &&
  !document.getElementById("portal-font")
) {
  const link = document.createElement("link");
  link.id = "portal-font";
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap";
  document.head.appendChild(link);
}
/** Dark or light text, whichever reads better on the brand colour. */
export function textOn(hex: string) {
  const value = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(value)) return "#fff";
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(value.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#16181d" : "#fff";
}
const NAME_KEY = "danto-portal-name";
export function storedName() {
  try {
    return localStorage.getItem(NAME_KEY) || "";
  } catch {
    return "";
  }
}
export function rememberName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* private mode: name just won't be remembered */
  }
}

/**
 * Who is answering. Pre-filled (from this browser, or the client name set on
 * the board) and shown as a line; the field only opens to change it.
 */
export function NameField({
  name,
  onChange,
}: {
  name: string;
  onChange: (name: string) => void;
}) {
  const [editing, setEditing] = useState(!name.trim());
  if (!editing && name.trim())
    return (
      <p className="pp-as">
        Answering as <strong>{name}</strong>
        <button
          type="button"
          className="pp-link"
          onClick={() => {
            onChange("");
            setEditing(true);
          }}
        >
          Not you?
        </button>
      </p>
    );
  return (
    <TextField
      label="Your name"
      size="small"
      value={name}
      autoFocus={editing}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{ htmlInput: { maxLength: 80 } }}
    />
  );
}
