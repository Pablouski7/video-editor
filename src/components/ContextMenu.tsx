import { Scissors, Trash2 } from 'lucide-react';
import { TimelineState } from '../types/editor';

interface ContextMenuProps {
  contextMenu: { x: number; y: number; id: string; type: 'video' | 'audio' | 'text' } | null;
  timeline: TimelineState;
  splitVideoClip: (clipId: string, time: number) => void;
  deleteClip: (id: string, type: 'video' | 'audio' | 'text') => void;
  deleteClipRipple: (id: string, type: 'video' | 'audio' | 'text') => void;
  onClose: () => void;
}

export default function ContextMenu({
  contextMenu,
  timeline,
  splitVideoClip,
  deleteClip,
  deleteClipRipple,
  onClose,
}: ContextMenuProps) {
  if (!contextMenu) return null;

  return (
    <div
      className="context-menu"
      style={{
        position: 'absolute',
        top: contextMenu.y,
        left: contextMenu.x,
        zIndex: 1000,
        background: 'var(--panel-bg)',
        border: '1px solid var(--border-color)',
        borderRadius: '8px',
        padding: '4px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
      }}
    >
      {contextMenu.type === 'video' && (
        <button
          className="btn btn-secondary"
          style={{ justifyContent: 'flex-start', padding: '6px 12px', fontSize: '0.85rem' }}
          onClick={() => {
            splitVideoClip(contextMenu.id, timeline.currentTime);
            onClose();
          }}
        >
          <Scissors size={14} style={{ marginRight: '8px' }} /> Cortar en Playhead
        </button>
      )}
      <button
        className="btn btn-secondary"
        style={{ justifyContent: 'flex-start', padding: '6px 12px', fontSize: '0.85rem' }}
        onClick={() => {
          deleteClip(contextMenu.id, contextMenu.type);
          onClose();
        }}
      >
        <Trash2 size={14} style={{ marginRight: '8px', color: '#ff4a4a' }} /> Eliminar
      </button>
      <button
        className="btn btn-secondary"
        style={{ justifyContent: 'flex-start', padding: '6px 12px', fontSize: '0.85rem' }}
        onClick={() => {
          deleteClipRipple(contextMenu.id, contextMenu.type);
          onClose();
        }}
      >
        <Trash2 size={14} style={{ marginRight: '8px', color: '#ff8c00' }} /> Eliminar con desplazamiento
      </button>
    </div>
  );
}
