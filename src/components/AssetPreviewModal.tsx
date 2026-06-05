import React, { useEffect, useRef } from 'react';
import { X, Film, Music } from 'lucide-react';
import { MediaAsset } from '../types/editor';

interface AssetPreviewModalProps {
  asset: MediaAsset;
  onClose: () => void;
}

export default function AssetPreviewModal({ asset, onClose }: AssetPreviewModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Añadir el elemento media al DOM temporalmente para preview
    const el = asset.element;
    if (el && containerRef.current) {
      el.controls = true;
      if (el instanceof HTMLVideoElement) {
        el.style.maxWidth = '100%';
        el.style.maxHeight = '400px';
        el.style.borderRadius = '8px';
      }
      containerRef.current.appendChild(el);
    }

    return () => {
      // Limpiar al cerrar — remover del DOM pero no destruir el elemento
      if (el && el.parentNode === containerRef.current) {
        el.pause();
        el.controls = false;
        containerRef.current?.removeChild(el);
      }
    };
  }, [asset]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content glass-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: '700px', width: '90%' }}>
        <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {asset.type === 'video' ? <Film size={18} /> : <Music size={18} />}
            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{asset.name}</span>
          </div>
          <button className="btn btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        <div ref={containerRef} style={{ display: 'flex', justifyContent: 'center', background: '#000', borderRadius: '8px', minHeight: '100px' }} />

        <div style={{ marginTop: '12px', fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', gap: '16px' }}>
          <span>Duración: {asset.duration.toFixed(1)}s</span>
          {asset.width && <span>Resolución: {asset.width}×{asset.height}</span>}
        </div>
      </div>
    </div>
  );
}
