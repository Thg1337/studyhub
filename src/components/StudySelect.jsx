import React from 'react'
import { subjectIdentity } from '../lib/subjectIdentity.js'
import { Select } from '@base-ui/react/select'
import { Check, ChevronsUpDown } from './Glyphs.jsx'

export default function StudySelect({
  id,
  label,
  value,
  options,
  onChange,
  disabled = false,
}) {
  const items = options.map((item) =>
    typeof item === 'object'
      ? { value: String(item.value), label: item.label }
      : { value: String(item), label: String(item) },
  )
  return (
    <Select.Root
      items={items}
      value={String(value ?? '')}
      disabled={disabled}
      modal={false}
      onValueChange={(next) => {
        if (next !== null) onChange(next)
      }}
    >
      <Select.Trigger id={id} aria-label={label} className="study-select">
        <Select.Value className="study-select-value" />
        <Select.Icon>
          <ChevronsUpDown size={17} aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          alignItemWithTrigger={false}
          sideOffset={7}
          collisionPadding={12}
          className="study-options-position"
        >
          <Select.Popup className="study-options glass-sheet">
            <Select.List className="study-options-list">
              {items.map((item) => (
                <Select.Item
                  key={item.value}
                  value={item.value}
                  label={item.label}
                  className="study-option"
                >
                  {subjectIdentity[item.value]?.mark && (
                    <span aria-hidden="true" className="option-mark">
                      {subjectIdentity[item.value].mark}
                    </span>
                  )}
                  <Select.ItemText>{item.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check size={17} aria-hidden="true" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
