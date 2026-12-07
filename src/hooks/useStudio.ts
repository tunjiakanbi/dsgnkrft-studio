import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CATALOG, DEFAULT_PLACEMENT } from '../../shared/catalog';
import { getPrintReadiness } from '../../shared/printMath';
import type {
  Catalog,
  DesignInput,
  GarmentColorId,
  PlacementState,
  PrintJob,
  PrintJobStatus,
  PrintSide,
  SavedDesign,
  SideDesign,
} from '../../shared/types';
import { PRINT_SIDES } from '../../shared/types';
import { api, ApiError } from '../api/client';
import { downloadJson } from '../lib/download';

export const SIDES = PRINT_SIDES;

const blankDesigns = (catalog: Catalog): Record<PrintSide, SideDesign> => ({
  Front: { presetId: catalog.presets[0].id, upload: null, placement: DEFAULT_PLACEMENT },
  Back: { presetId: catalog.presets[catalog.presets.length - 1].id, upload: null, placement: { ...DEFAULT_PLACEMENT, offsetY: 0 } },
});

export type ToastTone = 'success' | 'error' | 'info';
export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

const message = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong.');

/** All customizer state, shared by the mobile, tablet and desktop layouts, synced with the API. */
export function useStudio() {
  const [catalog, setCatalog] = useState<Catalog>(DEFAULT_CATALOG);
  const [colorId, setColorId] = useState<GarmentColorId>('vintage-black');
  const [side, setSide] = useState<PrintSide>('Front');
  const [designs, setDesigns] = useState(() => blankDesigns(DEFAULT_CATALOG));
  const [previewOpen, setPreviewOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);

  // The saved design being edited, if any, and a snapshot to tell whether there are unsaved changes.
  const [current, setCurrent] = useState<{ id: string; name: string; snapshot: string } | null>(null);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);
  const [printJobs, setPrintJobs] = useState<PrintJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<null | 'save' | 'export'>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback((text: string, tone: ToastTone = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, message: text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3500);
  }, []);
  const dismissToast = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));

  const garment = catalog.garments[0];
  const colorway = catalog.colorways.find((c) => c.id === colorId) ?? catalog.colorways[0];
  const design = designs[side];
  const preset = catalog.presets.find((p) => p.id === design.presetId) ?? catalog.presets[0];
  const readiness = useMemo(() => getPrintReadiness(design, garment.printAreaIn), [design, garment]);

  const toInput = useCallback(
    (name?: string): DesignInput => ({
      name,
      garmentId: garment.id,
      colorwayId: colorId,
      sides: Object.fromEntries(
        SIDES.map((s) => [s, { presetId: designs[s].presetId, uploadId: designs[s].upload?.id ?? null, placement: designs[s].placement }]),
      ) as DesignInput['sides'],
    }),
    [colorId, designs, garment.id],
  );
  const snapshot = JSON.stringify(toInput());
  const dirty = !current || current.snapshot !== snapshot;

  /* ---------- initial load ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cat, list, jobs] = await Promise.all([api.catalog(), api.listDesigns(), api.listPrintJobs()]);
        if (cancelled) return;
        setCatalog(cat);
        setSavedDesigns(list);
        setPrintJobs(jobs);
      } catch (e) {
        if (!cancelled) notify(`Couldn't load your designs: ${message(e)}`, 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [notify]);

  /* ---------- editing ---------- */
  const updateSide = (patch: Partial<SideDesign>) => setDesigns((d) => ({ ...d, [side]: { ...d[side], ...patch } }));
  const updatePlacement = (patch: Partial<PlacementState>) =>
    setDesigns((d) => ({ ...d, [side]: { ...d[side], placement: { ...d[side].placement, ...patch } } }));

  const uploadArtwork = async (file: File, onProgress?: (percent: number) => void) => {
    const upload = await api.uploadArtwork(file, onProgress);
    setDesigns((d) => ({ ...d, [side]: { ...d[side], upload } }));
    return upload;
  };

  /* ---------- saved designs ---------- */
  const openDesign = (saved: SavedDesign) => {
    setColorId(saved.colorwayId);
    setDesigns(saved.sides);
    const input: DesignInput = {
      garmentId: saved.garmentId,
      colorwayId: saved.colorwayId,
      sides: Object.fromEntries(
        SIDES.map((s) => [s, { presetId: saved.sides[s].presetId, uploadId: saved.sides[s].upload?.id ?? null, placement: saved.sides[s].placement }]),
      ) as DesignInput['sides'],
    };
    setCurrent({ id: saved.id, name: saved.name, snapshot: JSON.stringify(input) });
    setSide('Front');
  };

  const newDesign = () => {
    setDesigns(blankDesigns(catalog));
    setColorId(catalog.colorways[0].id);
    setCurrent(null);
    setSide('Front');
  };

  const upsertSaved = (saved: SavedDesign) =>
    setSavedDesigns((list) => [saved, ...list.filter((d) => d.id !== saved.id)]);

  const saveDesign = async () => {
    setBusy('save');
    try {
      const saved = current
        ? await api.updateDesign(current.id, toInput(current.name))
        : await api.createDesign(toInput());
      upsertSaved(saved);
      setCurrent({ id: saved.id, name: saved.name, snapshot });
      notify(current ? 'Design saved' : `Saved as “${saved.name}”`);
      return saved;
    } catch (e) {
      notify(message(e), 'error');
      return null;
    } finally {
      setBusy(null);
    }
  };

  const renameDesign = async (id: string, name: string) => {
    try {
      const saved = await api.renameDesign(id, name);
      setSavedDesigns((list) => list.map((d) => (d.id === id ? saved : d)));
      if (current?.id === id) setCurrent({ ...current, name: saved.name });
      return true;
    } catch (e) {
      notify(message(e), 'error');
      return false;
    }
  };

  const duplicateDesign = async (id: string) => {
    try {
      upsertSaved(await api.duplicateDesign(id));
      notify('Design duplicated');
    } catch (e) {
      notify(message(e), 'error');
    }
  };

  const deleteDesign = async (id: string) => {
    try {
      await api.deleteDesign(id);
      setSavedDesigns((list) => list.filter((d) => d.id !== id));
      // Keep what's on screen, but as an unsaved design.
      if (current?.id === id) setCurrent(null);
      notify('Design deleted', 'info');
    } catch (e) {
      notify(message(e), 'error');
    }
  };

  /* ---------- print jobs ---------- */
  const exportSpec = async () => {
    setBusy('export');
    try {
      const job = await api.createPrintJob(current && !dirty ? { designId: current.id } : { design: toInput(current?.name) });
      setPrintJobs((jobs) => [job, ...jobs]);
      const date = job.createdAt.slice(0, 10);
      downloadJson(job.spec, `dsgnkrft-print-spec-${job.colorwayId}-${date}.json`);
      notify(job.printReady ? 'Print spec exported and added to the queue' : 'Exported with print warnings: check the queue', job.printReady ? 'success' : 'info');
    } catch (e) {
      notify(message(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const setJobStatus = async (id: string, status: PrintJobStatus) => {
    try {
      const job = await api.setPrintJobStatus(id, status);
      setPrintJobs((jobs) => jobs.map((j) => (j.id === id ? job : j)));
      notify(status === 'sent' ? 'Sent to print' : status === 'ready' ? 'Marked ready' : 'Moved back to draft');
    } catch (e) {
      notify(message(e), 'error');
    }
  };

  const deleteJob = async (id: string) => {
    try {
      await api.deletePrintJob(id);
      setPrintJobs((jobs) => jobs.filter((j) => j.id !== id));
    } catch (e) {
      notify(message(e), 'error');
    }
  };

  const downloadJob = (job: PrintJob) =>
    downloadJson(job.spec, `dsgnkrft-print-spec-${job.colorwayId}-${job.createdAt.slice(0, 10)}.json`);

  // Revoke object URLs created for the in-browser fallback when the page goes away.
  const urls = useRef<string[]>([]);
  useEffect(() => {
    SIDES.forEach((s) => {
      const url = designs[s].upload?.url;
      if (url?.startsWith('blob:') && !urls.current.includes(url)) urls.current.push(url);
    });
  }, [designs]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  return {
    catalog,
    garment,
    colorway,
    setColorId,
    side,
    setSide,
    design,
    designs,
    preset,
    readiness,
    updateSide,
    updatePlacement,
    uploadArtwork,
    exportSpec,
    previewOpen,
    openPreview: () => setPreviewOpen(true),
    closePreview: () => setPreviewOpen(false),
    libraryOpen,
    openLibrary: () => setLibraryOpen(true),
    closeLibrary: () => setLibraryOpen(false),
    // saved data
    loading,
    busy,
    current,
    dirty,
    savedDesigns,
    printJobs,
    saveDesign,
    openDesign,
    newDesign,
    renameDesign,
    duplicateDesign,
    deleteDesign,
    setJobStatus,
    deleteJob,
    downloadJob,
    toasts,
    dismissToast,
  };
}

export type Studio = ReturnType<typeof useStudio>;
