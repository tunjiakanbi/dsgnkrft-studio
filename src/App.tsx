import { DesktopWorkspace, MobileWorkspace, TabletWorkspace } from './components/studio/layouts';
import { DesignLibrary } from './components/studio/DesignLibrary';
import { MockupPreviewModal } from './components/studio/MockupPreviewModal';
import { Toasts } from './components/studio/Toasts';
import { useBreakpoint } from './hooks/useBreakpoint';
import { useStudio } from './hooks/useStudio';

export default function App() {
  const studio = useStudio();
  const breakpoint = useBreakpoint();
  const Workspace = { mobile: MobileWorkspace, tablet: TabletWorkspace, desktop: DesktopWorkspace }[breakpoint];

  return (
    <div className="min-h-screen bg-bg-canvas font-sans text-text-primary">
      <Workspace studio={studio} />
      <MockupPreviewModal
        open={studio.previewOpen}
        onClose={studio.closePreview}
        onExport={studio.exportSpec}
        garment={studio.garment}
        colorway={studio.colorway}
        side={studio.side}
        design={studio.design}
        preset={studio.preset}
        readiness={studio.readiness}
      />
      <DesignLibrary studio={studio} />
      <Toasts studio={studio} />
    </div>
  );
}
