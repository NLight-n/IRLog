import React, { useState } from 'react';

export interface PacsLinkItem {
  label: string;
  url: string;
}

interface SingleProps {
  mode: 'single';
  label?: string;
  inlineHeader?: React.ReactNode;
  value: PacsLinkItem | null | undefined;
  onChange?: (next: PacsLinkItem | null) => void;
  readOnly?: boolean;
  placeholderLabel?: string;
}

interface MultiProps {
  mode: 'multi';
  label?: string;
  inlineHeader?: React.ReactNode;
  value: PacsLinkItem[] | null | undefined;
  onChange?: (next: PacsLinkItem[]) => void;
  readOnly?: boolean;
  placeholderLabel?: string;
}

type PacsLinksFieldProps = SingleProps | MultiProps;

function isExtensionPacsLink(url: string): boolean {
  return url.startsWith('http://192.168.10.222/PACSStudyList#');
}

export default function PacsLinksField(props: PacsLinksFieldProps) {
  const { mode, label, inlineHeader, readOnly = false, placeholderLabel = 'e.g. CECT / MRI / Post-op' } = props;
  const [draftLabel, setDraftLabel] = useState('');
  const [draftUrl, setDraftUrl] = useState('');

  const items: PacsLinkItem[] =
    mode === 'single'
      ? props.value && props.value.url
        ? [props.value]
        : []
      : Array.isArray(props.value)
        ? props.value.filter((item) => item && item.url)
        : [];

  const handleAdd = () => {
    const cleanUrl = draftUrl.trim();
    if (!cleanUrl) return;
    const cleanLabel = draftLabel.trim() || `PACS Study${items.length > 0 ? ` ${items.length + 1}` : ''}`;
    const entry: PacsLinkItem = { label: cleanLabel, url: cleanUrl };

    if (mode === 'single') {
      props.onChange?.(entry);
    } else {
      props.onChange?.([...items, entry]);
    }
    setDraftLabel('');
    setDraftUrl('');
  };

  const handleRemove = (idx: number) => {
    if (mode === 'single') {
      props.onChange?.(null);
    } else {
      props.onChange?.(items.filter((_, i) => i !== idx));
    }
  };

  const chipsRow = items.length > 0 ? (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {items.map((item, idx) => (
        <div
          key={`${item.url}-${idx}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '2px 8px',
            borderRadius: 6,
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            fontSize: 12,
          }}
        >
          <a
            href={item.url}
            target={isExtensionPacsLink(item.url) ? undefined : '_blank'}
            rel={isExtensionPacsLink(item.url) ? undefined : 'noopener noreferrer'}
            onClick={(e) => e.stopPropagation()}
            style={{
              color: '#1d4ed8',
              fontWeight: 600,
              textDecoration: 'none',
            }}
            title={item.url}
          >
            🔗 {item.label || 'PACS Study'}
          </a>
          {!readOnly && (
            <button
              type="button"
              onClick={() => handleRemove(idx)}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#dc2626',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 13,
                lineHeight: 1,
                padding: '0 2px',
              }}
              title="Remove link"
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  ) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {inlineHeader ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>{inlineHeader}</div>
          {chipsRow}
        </div>
      ) : (
        <>
          {label && (
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-gray-700, #374151)' }}>
              {label}
            </span>
          )}
          {chipsRow || (readOnly && (
            <div
              className="form-input bg-gray-50"
              style={{ color: '#9ca3af', fontSize: 13 }}
            >
              -
            </div>
          ))}
        </>
      )}

      {!readOnly && (mode === 'multi' || items.length === 0) && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            placeholder={placeholderLabel}
            className="form-input"
            style={{
              flex: '1 1 120px',
              minWidth: 110,
              padding: '4px 8px',
              border: '1px solid var(--color-gray-300, #d1d5db)',
              borderRadius: 6,
              fontSize: 12,
              height: 30,
            }}
          />
          <input
            type="text"
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Paste PACS link (from Medsynapse)"
            className="form-input"
            style={{
              flex: '2 1 180px',
              minWidth: 150,
              padding: '4px 8px',
              border: '1px solid var(--color-gray-300, #d1d5db)',
              borderRadius: 6,
              fontSize: 12,
              height: 30,
            }}
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!draftUrl.trim()}
            style={{
              padding: '4px 10px',
              height: 30,
              borderRadius: 6,
              border: 'none',
              backgroundColor: draftUrl.trim() ? '#1e40af' : '#cbd5e1',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 600,
              cursor: draftUrl.trim() ? 'pointer' : 'default',
              whiteSpace: 'nowrap',
            }}
          >
            {mode === 'single' ? 'Set Link' : '+ Add Link'}
          </button>
        </div>
      )}
    </div>
  );
}
