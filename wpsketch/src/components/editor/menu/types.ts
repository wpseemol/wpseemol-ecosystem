export type MenuKey =
  | "File"
  | "Edit"
  | "Image"
  | "Layer"
  | "Select"
  | "Filter"
  | "View"
  | "Window"
  | "More";

export type MenuItem = {
  type?: "item";
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  action?: () => void;
  children?: MenuEntry[];
};

export type MenuSeparator = { type: "separator" };

export type MenuEntry = MenuItem | MenuSeparator;

export type EditorMenu = { key: MenuKey; items: MenuEntry[] };

export const SEP: MenuSeparator = { type: "separator" };
