import type { ReactNode } from 'react'
import type { TrailRecapTemplateId } from '@/lib/trailRecap/templates'

/** What is going on with the shown template. */
export type EditorView = 'preview' | 'adjust' | 'making' | 'done'

/** The parts every editor layout arranges. */
export interface EditorLayoutProps {
  view: EditorView;
  templateId: TrailRecapTemplateId;
  templateName: string;
  live: ReactNode;
  /** Null for images and while making. */
  playbar: ReactNode;
  settings: ReactNode;
  /** What leads away from the settings, set apart below them; null when the template has nothing of the kind. */
  settingsFooter: ReactNode;
  /** The main actions; on phones also the button that opens the settings. */
  actions: ReactNode;
  onAdjust: () => void;
  onAdjustDone: () => void;
}
