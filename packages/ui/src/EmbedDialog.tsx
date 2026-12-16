import { useState, type ReactNode } from "react";
import {
  Dialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import {
  IconCheck,
  IconCode,
  IconCopy,
  IconExternalLink,
} from "@tabler/icons-react";
import { Button } from "./Button";
import { NumberField } from "./Fields";
import { embedUrl, type EmbedParams } from "./params";

const CopyField = ({
  label,
  value,
  rows = 1,
}: {
  label: string;
  value: string;
  rows?: number;
}) => {
  const [copied, setCopied] = useState(false);
  const id = `embed-${label.replace(/\W+/g, "-").toLowerCase()}`;
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="az-field az-copy-field">
      <label className="az-label" htmlFor={id}>
        {label}
      </label>
      <div className="az-copy-row">
        <textarea
          id={id}
          className="az-input az-copy-text"
          readOnly
          rows={rows}
          value={value}
          onFocus={(event) => event.currentTarget.select()}
        />
        <Button onPress={copy} aria-label={`Copy ${label}`}>
          {copied ? (
            <IconCheck size={18} aria-hidden />
          ) : (
            <IconCopy size={18} aria-hidden />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
};

interface EmbedDialogProps {
  // The page's current settings, as URL parameters
  params: EmbedParams;
  // Words describing the settings, e.g. "Example 2, from B to J"
  summary?: string;
  // Further URLs worth offering, e.g. a setup view
  extras?: { label: string; url: string; description: string }[];
  // Extra choices for the embedded page, which the caller turns into params
  options?: ReactNode;
}

// "Embed" button opening a dialog with this page's URL (with its current
// settings) and an iframe snippet to copy into an LMS
export const EmbedButton = ({
  params,
  summary,
  extras = [],
  options,
}: EmbedDialogProps) => {
  const [height, setHeight] = useState(900);

  return (
    <DialogTrigger>
      <Button>
        <IconCode size={18} aria-hidden /> Embed
      </Button>
      <ModalOverlay className="az-modal-overlay" isDismissable>
        <Modal className="az-modal is-wide">
          <Dialog className="az-dialog">
            {({ close }) => {
              const url = embedUrl(params);
              return (
                <>
                  <Heading slot="title">Embed this page</Heading>
                  <p>
                    The link opens this page with its current settings
                    {summary ? ` (${summary})` : ""}. Change the settings on the
                    page first to embed a different set-up. In an OpenLearning
                    iFrame widget the frame resizes to fit.
                  </p>
                  {options}
                  <CopyField label="Link" value={url} rows={2} />
                  <NumberField
                    label="Frame height (px)"
                    value={height}
                    onChange={setHeight}
                    minValue={200}
                    maxValue={4000}
                  />
                  <CopyField
                    label="iframe code"
                    value={`<iframe src="${url}" width="100%" height="${height}" style="border: 0"></iframe>`}
                    rows={3}
                  />
                  {extras.map((extra) => (
                    <div key={extra.label}>
                      <CopyField
                        label={extra.label}
                        value={extra.url}
                        rows={2}
                      />
                      <p className="az-help">{extra.description}</p>
                    </div>
                  ))}
                  <div className="az-dialog-actions">
                    <a
                      className="az-button"
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <IconExternalLink size={18} aria-hidden /> Preview
                    </a>
                    <Button variant="primary" onPress={close}>
                      Done
                    </Button>
                  </div>
                </>
              );
            }}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
};
