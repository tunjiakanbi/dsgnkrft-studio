import { DesktopWorkspace, MobileWorkspace, TabletWorkspace } from './components/studio/layouts';
import { MockupPreviewModal } from './components/studio/MockupPreviewModal';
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
        colorway={studio.colorway}
        side={studio.side}
        design={studio.design}
        preset={studio.preset}
        readiness={studio.readiness}
      />
    </div>
  );
}
