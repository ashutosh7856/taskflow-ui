import { TextField } from "@mui/material";
import axios from "axios";
import { useState } from "react";

export const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000",
  headers: { "Content-Type": "application/json" },
});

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
