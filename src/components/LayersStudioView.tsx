import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Cloud,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { uid } from '../lib/store';
import {
  deleteLayerFromCloud,
  listSavedLayers,
  saveLayerToCloud,
  type CloudSavedLayer,
} from '../lib/firebaseSync';
import {
  moveSvgLayer,
  parseSvgLayersAndTexts,
  recolorSvgLayer,
  sanitizeSvgMarkup,
  STARTER_SVG_TEMPLATES,
  toggleSvgLayerVisibility,
  updateSvgTextCopy,
} from '../lib/svgLayers';

interface LayersStudioViewProps {
  userId?: string | null;
  onToast: (msg: string) => void;
}

export function LayersStudioView({ userId, onToast }: LayersStudioViewProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState(STARTER_SVG_TEMPLATES[0].id);
  const [title, setTitle] = useState(STARTER_SVG_TEMPLATES[0].title);
  const [svgMarkup, setSvgMarkup] = useState(() => sanitizeSvgMarkup(STARTER_SVG_TEMPLATES[0].svg));
  const [editorTab, setEditorTab] = useState<'layers' | 'text'>('layers');

  const [aiMode, setAiMode] = useState<'svg' | 'png'>('svg');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '1:1' | '4:3' | '3:4'>('16:9');
  const [transparentPng, setTransparentPng] = useState(true);
  const [busy, setBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [generatedPngUrl, setGeneratedPngUrl] = useState('');

  const [cloudLayers, setCloudLayers] = useState<CloudSavedLayer[]>([]);
  const [savingCloud, setSavingCloud] = useState(false);

  useEffect(() => {
    if (!userId) {
      setCloudLayers([]);
      return;
    }
    listSavedLayers(userId)
      .then(setCloudLayers)
      .catch(() => {});
  }, [userId]);

  const safeSvg = useMemo(() => sanitizeSvgMarkup(svgMarkup), [svgMarkup]);
  const { layers, texts } = useMemo(() => parseSvgLayersAndTexts(safeSvg), [safeSvg]);

  const loadTemplate = (id: string) => {
    const tpl = STARTER_SVG_TEMPLATES.find((t) => t.id === id) || STARTER_SVG_TEMPLATES[0];
    setSelectedTemplateId(tpl.id);
    setTitle(tpl.title);
    setSvgMarkup(sanitizeSvgMarkup(tpl.svg));
    onToast(`Loaded ${tpl.title}`);
  };

  const handleUploadSvg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const cleaned = sanitizeSvgMarkup(raw);
      if (!cleaned || !/<svg[\s>]/i.test(cleaned)) {
        onToast('That file does not contain valid SVG markup.');
        return;
      }
      setTitle(file.name.replace(/\.svg$/i, '') || 'Uploaded SVG');
      setSvgMarkup(cleaned);
      onToast('SVG loaded and sanitized');
    } catch {
      onToast('Could not read SVG file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportSvg = () => {
    if (!safeSvg) return;
    const blob = new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'lifecare-graphic').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported editable .svg');
  };

  const handleSaveCloud = async () => {
    if (!userId || !safeSvg) return;
    setSavingCloud(true);
    try {
      const item: CloudSavedLayer = {
        id: uid(),
        title: title.trim() || 'Editable Graphic',
        svg: safeSvg,
      };
      await saveLayerToCloud(userId, item);
      setCloudLayers((prev) => [item, ...prev].slice(0, 30));
      onToast('Saved layered SVG to Firebase');
    } catch {
      onToast('Could not save graphic to Firebase.');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setAiError('Describe the graphic or card you want to generate.');
      return;
    }
    setBusy(true);
    setAiError('');
    try {
      if (aiMode === 'svg') {
        const res = await fetch('/api/ai/layered-svg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: prompt.trim(), aspectRatio }),
        });
        const data = await res.json();
        if (!res.ok) {
          setAiError(data?.error || 'Could not generate layered SVG.');
          return;
        }
        const cleaned = sanitizeSvgMarkup(String(data.svg || ''));
        if (!cleaned) {
          setAiError('Returned SVG was empty after sanitization.');
          return;
        }
        setTitle(prompt.trim().slice(0, 48));
        setSvgMarkup(cleaned);
        onToast('Generated editable SVG layers');
      } else {
        const res = await fetch('/api/ai/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: prompt.trim(),
            aspectRatio,
            transparent: transparentPng,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setAiError(data?.error || 'Could not generate PNG image.');
          return;
        }
        setGeneratedPngUrl(String(data.dataUrl || ''));
        onToast('Generated image asset');
      }
    } catch {
      setAiError('Error contacting Nano Banana 3 studio endpoint.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 animate-view">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Create Editable Layers</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Toggle &amp; reorder SVG groups, edit text live, recolor shapes, export clean .svg, or generate layered assets with Nano Banana 3.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Upload .svg
            <input type="file" accept=".svg,image/svg+xml" className="hidden" onChange={handleUploadSvg} />
          </label>
          <button
            type="button"
            onClick={handleExportSvg}
            className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Download className="w-4 h-4" />
            Export .svg
          </button>
        </div>
      </div>

      {/* Starter Template Strip + Graphic Title */}
      <section
        className="rounded-2xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold mr-1" style={{ color: 'var(--muted)' }}>
            Templates:
          </span>
          {STARTER_SVG_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => loadTemplate(tpl.id)}
              className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: selectedTemplateId === tpl.id ? 'var(--accent-soft)' : 'var(--card-elevated)',
                borderColor: selectedTemplateId === tpl.id ? 'var(--accent)' : 'var(--border)',
                color: selectedTemplateId === tpl.id ? 'var(--accent)' : 'var(--text)',
              }}
            >
              {tpl.title}
            </button>
          ))}
          <button
            type="button"
            onClick={() => loadTemplate(selectedTemplateId)}
            title="Reset template"
            className="min-h-[38px] px-2.5 rounded-xl border text-xs flex items-center gap-1"
            style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Graphic title"
            placeholder="Graphic title"
            className="min-h-[40px] px-3 rounded-xl border text-xs w-full min-w-0 flex-1 sm:w-auto sm:min-w-[180px]"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          {userId && (
            <button
              type="button"
              disabled={savingCloud}
              onClick={handleSaveCloud}
              className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0"
              style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
            >
              <Cloud className="w-3.5 h-3.5" />
              {savingCloud ? 'Saving...' : 'Save to Cloud'}
            </button>
          )}
        </div>
      </section>

      {/* Main Editor Grid: Canvas (left 7) + Inspector (right 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* Interactive SVG Canvas */}
          <section
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold flex items-center gap-1.5">
                <Layers className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Live Sanitized SVG Canvas
              </span>
              <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
                {layers.length} groups · {texts.length} text nodes
              </span>
            </div>

            <div
              className="rounded-xl border p-3 overflow-hidden flex items-center justify-center [&_svg]:w-full [&_svg]:h-auto [&_svg]:max-h-[420px]"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: '#0b1220',
              }}
              data-testid="svg-preview-canvas"
              dangerouslySetInnerHTML={{ __html: safeSvg }}
            />
          </section>

          {/* AI Generation Panel (Nano Banana 3) */}
          <form
            onSubmit={handleAiGenerate}
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                AI Studio (Nano Banana 3)
              </h2>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg border" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setAiMode('svg');
                    setAiError('');
                  }}
                  className="px-2.5 py-1 rounded-md text-xs font-semibold"
                  style={{
                    backgroundColor: aiMode === 'svg' ? 'var(--accent)' : 'transparent',
                    color: aiMode === 'svg' ? 'var(--accent-fg)' : 'var(--muted)',
                  }}
                >
                  Layered SVG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAiMode('png');
                    setAiError('');
                  }}
                  className="px-2.5 py-1 rounded-md text-xs font-semibold"
                  style={{
                    backgroundColor: aiMode === 'png' ? 'var(--accent)' : 'transparent',
                    color: aiMode === 'png' ? 'var(--accent-fg)' : 'var(--muted)',
                  }}
                >
                  Transparent PNG
                </button>
              </div>
            </div>

            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                aiMode === 'svg'
                  ? 'e.g. Clean hospital emergency ID card with separate background, icon badge, and patient text layers'
                  : 'e.g. Minimal flat medical water bottle icon on a transparent background'
              }
              className="w-full p-3 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as '16:9' | '1:1' | '4:3' | '3:4')}
                aria-label="Aspect ratio"
                className="min-h-[40px] px-2.5 rounded-xl border text-xs"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <option value="16:9">16:9 Wide</option>
                <option value="1:1">1:1 Square</option>
                <option value="4:3">4:3 Card</option>
                <option value="3:4">3:4 Poster</option>
              </select>

              {aiMode === 'png' && (
                <label className="min-h-[40px] px-3 rounded-xl border text-xs flex items-center gap-2 cursor-pointer" style={{ borderColor: 'var(--border)' }}>
                  <input
                    type="checkbox"
                    checked={transparentPng}
                    onChange={(e) => setTransparentPng(e.target.checked)}
                  />
                  Transparent background
                </label>
              )}

              <button
                type="submit"
                disabled={busy}
                className="ml-auto min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {busy ? 'Generating...' : aiMode === 'svg' ? 'Generate SVG Layers' : 'Generate PNG'}
              </button>
            </div>

            {aiError && (
              <div className="p-3 rounded-xl border text-xs" style={{ borderColor: 'var(--leak)', color: 'var(--leak)' }}>
                {aiError}
              </div>
            )}

            {generatedPngUrl && (
              <div className="pt-2 space-y-2">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Generated PNG Asset
                </div>
                <img src={generatedPngUrl} alt="Generated PNG asset" className="max-h-56 rounded-xl border" style={{ borderColor: 'var(--border)' }} />
              </div>
            )}
          </form>
        </div>

        {/* Right 5 columns: Layers & Live Text Inspector */}
        <div className="lg:col-span-5 space-y-4">
          <section
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => setEditorTab('layers')}
                className="min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: editorTab === 'layers' ? 'var(--accent)' : 'transparent',
                  color: editorTab === 'layers' ? 'var(--accent-fg)' : 'var(--muted)',
                }}
              >
                <Layers className="w-3.5 h-3.5" />
                Layers ({layers.length})
              </button>
              <button
                type="button"
                onClick={() => setEditorTab('text')}
                className="min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: editorTab === 'text' ? 'var(--accent)' : 'transparent',
                  color: editorTab === 'text' ? 'var(--accent-fg)' : 'var(--muted)',
                }}
              >
                <Type className="w-3.5 h-3.5" />
                Text Copy ({texts.length})
              </button>
            </div>

            {editorTab === 'layers' && (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {layers.length === 0 ? (
                  <p className="text-xs py-4" style={{ color: 'var(--muted)' }}>
                    No &lt;g&gt; layer groups detected in this SVG. Switch to Text Copy or upload a grouped SVG.
                  </p>
                ) : (
                  layers.map((layer, idx) => (
                    <div
                      key={`${layer.id}-${idx}`}
                      className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--card-elevated)',
                        borderColor: 'var(--border)',
                        opacity: layer.visible ? 1 : 0.55,
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">{layer.label}</div>
                        <div className="text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
                          #{layer.id}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="color"
                          aria-label={`Recolor ${layer.label}`}
                          value={/^#[0-9a-f]{6}$/i.test(layer.fill || '') ? layer.fill : '#2dd4bf'}
                          onChange={(e) => setSvgMarkup((prev) => recolorSvgLayer(prev, layer.index, e.target.value))}
                          className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => setSvgMarkup((prev) => moveSvgLayer(prev, layer.index, -1))}
                          aria-label={`Move ${layer.label} backward`}
                          className="min-h-[40px] min-w-[36px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === layers.length - 1}
                          onClick={() => setSvgMarkup((prev) => moveSvgLayer(prev, layer.index, 1))}
                          aria-label={`Move ${layer.label} forward`}
                          className="min-h-[40px] min-w-[36px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSvgMarkup((prev) => toggleSvgLayerVisibility(prev, layer.index))}
                          aria-label={layer.visible ? `Hide ${layer.label}` : `Show ${layer.label}`}
                          className="min-h-[40px] min-w-[38px] rounded-lg border flex items-center justify-center"
                          style={{
                            borderColor: 'var(--border)',
                            color: layer.visible ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {editorTab === 'text' && (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                {texts.length === 0 ? (
                  <p className="text-xs py-4" style={{ color: 'var(--muted)' }}>
                    No &lt;text&gt; nodes found in this SVG.
                  </p>
                ) : (
                  texts.map((node) => (
                    <div key={node.index} className="space-y-1">
                      <label className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                        Text #{node.index + 1}
                      </label>
                      <input
                        type="text"
                        value={node.text}
                        onChange={(e) => setSvgMarkup((prev) => updateSvgTextCopy(prev, node.index, e.target.value))}
                        className="w-full min-h-[40px] px-3 rounded-xl border text-xs"
                        style={{
                          backgroundColor: 'var(--card-elevated)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                        }}
                      />
                    </div>
                  ))
                )}
              </div>
            )}
          </section>

          {userId && (
            <section
              className="rounded-2xl border p-4 space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Cloud className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Cloud Saved Graphics ({cloudLayers.length})
              </h2>
              {cloudLayers.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Click Save to Cloud above to store your edited SVG layers in Firestore.
                </p>
              ) : (
                <div className="space-y-2">
                  {cloudLayers.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                      style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setTitle(item.title);
                          setSvgMarkup(sanitizeSvgMarkup(item.svg));
                          onToast(`Loaded ${item.title}`);
                        }}
                        className="text-left min-w-0 flex-1 text-xs font-semibold truncate"
                      >
                        {item.title}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteLayerFromCloud(userId, item.id);
                          setCloudLayers((prev) => prev.filter((x) => x.id !== item.id));
                          onToast('Removed saved graphic');
                        }}
                        aria-label={`Delete ${item.title}`}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center"
                        style={{ color: 'var(--muted)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
