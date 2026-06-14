import { Check, Copy, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Diagram } from '../types/payment';

type Props = {
  diagram: Diagram;
  onClose: () => void;
};

export function ShareModal({ diagram, onClose }: Props) {
  const [copied, setCopied] = useState<'url' | 'embed' | null>(null);
  const publicUrl = useMemo(() => {
    const id = diagram.publicId ?? diagram.id ?? 'draft';
    return `${window.location.origin}/d/${id}`;
  }, [diagram.id, diagram.publicId]);

  const embedCode = `<iframe src="${publicUrl}" title="${diagram.title}" width="100%" height="560" style="border:0;border-radius:8px;overflow:hidden"></iframe>`;

  const copy = async (value: string, key: 'url' | 'embed') => {
    await navigator.clipboard.writeText(value);
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1600);
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="share-modal" role="dialog" aria-modal="true" aria-label="Share diagram">
        <div className="share-modal__header">
          <div>
            <p className="eyebrow">Share</p>
            <h2>Public embed</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <label className="field">
          <span>Public URL</span>
          <div className="copy-row">
            <input readOnly value={publicUrl} />
            <button type="button" onClick={() => copy(publicUrl, 'url')} aria-label="Copy public URL">
              {copied === 'url' ? <Check size={17} /> : <Copy size={17} />}
            </button>
          </div>
        </label>

        <label className="field">
          <span>Iframe code</span>
          <div className="copy-row copy-row--textarea">
            <textarea readOnly value={embedCode} />
            <button type="button" onClick={() => copy(embedCode, 'embed')} aria-label="Copy iframe code">
              {copied === 'embed' ? <Check size={17} /> : <Copy size={17} />}
            </button>
          </div>
        </label>
      </div>
    </div>
  );
}
