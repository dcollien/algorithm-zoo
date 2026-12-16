import type { ReactNode } from "react";
import {
  Checkbox as AriaCheckbox,
  Group,
  Input,
  Label,
  NumberField as AriaNumberField,
  Slider as AriaSlider,
  SliderOutput,
  SliderThumb,
  SliderTrack,
} from "react-aria-components";
import { IconCheck } from "@tabler/icons-react";

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  minValue?: number;
  maxValue?: number;
  step?: number;
}

// Keeps whatever is typed until it's committed (on blur or Enter), so a
// half-typed number never reaches the algorithm.
export const NumberField = ({
  label,
  value,
  onChange,
  minValue = 1,
  maxValue,
  step = 1,
}: NumberFieldProps) => (
  <AriaNumberField
    className="az-field"
    value={value}
    minValue={minValue}
    maxValue={maxValue}
    step={step}
    onChange={(next) => {
      if (Number.isFinite(next)) onChange(next);
    }}
  >
    <Label className="az-label">{label}</Label>
    <Group className="az-number-field-group">
      <Input className="az-input" />
    </Group>
  </AriaNumberField>
);

interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  minValue: number;
  maxValue: number;
  step?: number;
  format?: (value: number) => string;
}

export const Slider = ({
  label,
  value,
  onChange,
  minValue,
  maxValue,
  step = 1,
  format,
}: SliderProps) => (
  <AriaSlider
    className="az-slider"
    value={value}
    onChange={onChange}
    minValue={minValue}
    maxValue={maxValue}
    step={step}
  >
    <Label className="az-label">{label}</Label>
    <SliderOutput>
      {({ state }) =>
        format ? format(state.values[0]) : state.getThumbValueLabel(0)
      }
    </SliderOutput>
    <SliderTrack className="az-slider-track">
      <SliderThumb className="az-slider-thumb" />
    </SliderTrack>
  </AriaSlider>
);

interface CheckboxProps {
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
  children: ReactNode;
  value?: string;
}

export const Checkbox = ({
  isSelected,
  onChange,
  children,
  value,
}: CheckboxProps) => (
  <AriaCheckbox
    className="az-checkbox"
    isSelected={isSelected}
    onChange={onChange}
    value={value}
  >
    {({ isSelected }) => (
      <>
        <span className="az-checkbox-box" aria-hidden>
          {isSelected && <IconCheck size={14} stroke={3} />}
        </span>
        {children}
      </>
    )}
  </AriaCheckbox>
);
