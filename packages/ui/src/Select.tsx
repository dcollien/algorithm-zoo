import type { Key } from "react";
import {
  Button as AriaButton,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
} from "react-aria-components";
import { IconSelector } from "@tabler/icons-react";

export interface SelectOption {
  id: string;
  label: string;
}

interface SelectProps {
  label: string;
  // Show the label to screen readers only
  hideLabel?: boolean;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  width?: string;
  isDisabled?: boolean;
}

export const Select = ({
  label,
  hideLabel,
  options,
  value,
  onChange,
  width,
  isDisabled,
}: SelectProps) => (
  <AriaSelect
    className="az-field"
    selectedKey={value}
    onSelectionChange={(key: Key | null) =>
      key !== null && onChange(String(key))
    }
    isDisabled={isDisabled}
  >
    <Label className={hideLabel ? "az-visually-hidden" : "az-label"}>
      {label}
    </Label>
    <AriaButton className="az-select-button" style={{ width }}>
      <SelectValue />
      <IconSelector size={16} aria-hidden />
    </AriaButton>
    <Popover className="az-popover">
      <ListBox className="az-listbox" items={options}>
        {(option) => (
          <ListBoxItem className="az-listbox-item" id={option.id}>
            {option.label}
          </ListBoxItem>
        )}
      </ListBox>
    </Popover>
  </AriaSelect>
);
