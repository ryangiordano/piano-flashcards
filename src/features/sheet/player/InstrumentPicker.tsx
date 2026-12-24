import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, Piano, Wind } from "lucide-react";
import { RailButton } from "../../sidebar";
import { PLAY_ALONG, type PlayAlong } from "./instrument";

const ICONS = { piano: Piano, ocarina: Wind };

export function InstrumentPicker({ value, onChange }: { value: PlayAlong; onChange: (id: PlayAlong) => void }) {
  const [open, setOpen] = useState(false);
  const Icon = ICONS[value];
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <RailButton icon={<Icon size={22} />} label={`Instrument: ${PLAY_ALONG.find((i) => i.id === value)!.name}`} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="pop" side="right" align="center" sideOffset={12} collisionPadding={12}>
          <div className="pop-list" role="listbox" aria-label="Instrument">
            {PLAY_ALONG.map(({ id, name }) => {
              const Option = ICONS[id];
              return (
                <button
                  key={id}
                  role="option"
                  aria-selected={id === value}
                  className="pop-option"
                  onClick={() => {
                    onChange(id);
                    setOpen(false);
                  }}
                >
                  <Option size={20} />
                  <span>{name}</span>
                  {id === value && <Check size={18} />}
                </button>
              );
            })}
          </div>
          <Popover.Arrow className="pop-arrow" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
