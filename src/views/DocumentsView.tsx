import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Search,
  FileText,
  Trash2,
  Download,
  Eye,
  X,
} from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { AdminDocument, DocumentCategory } from '../types/healthcare';
import { downloadTextFile, formatBytes } from '../utils/formatters';
import { ConfirmDialog } from '../components/ConfirmDialog';

const DOC_CATEGORIES: DocumentCategory[] = [
  'Patient Registration',
  'Insurance Card / Claim',
  'Consent Form',
  'Billing Receipt',
  'Lab Admin Order',
  'ID Proof',
];

export function DocumentsView() {
  const { store, addDocument, deleteDocument, pushToast } = useHealthcare();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | DocumentCategory>('All');
  const [showUpload, setShowUpload] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<AdminDocument | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminDocument | null>(null);

  // Upload form
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [patientId, setPatientId] = useState(store.patients[0]?.id || '');
  const [category, setCategory] = useState<DocumentCategory>('Patient Registration');
  const [tags, setTags] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    type: string;
    size: number;
    dataUrl?: string;
  } | null>(null);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.documents
      .filter((d) => (categoryFilter === 'All' ? true : d.category === categoryFilter))
      .filter((d) => {
        if (!q) return true;
        const pt = store.patients.find((p) => p.id === d.patientId);
        return (
          d.title.toLowerCase().includes(q) ||
          d.fileName.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q)) ||
          (pt?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  }, [store.documents, store.patients, search, categoryFilter]);

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }
    if (file.size <= 300 * 1024 && (file.type.startsWith('image/') || file.type.startsWith('text/'))) {
      const reader = new FileReader();
      reader.onload = () => {
        setSelectedFile({
          name: file.name,
          type: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
        });
      };
      reader.readAsDataURL(file);
    } else {
      setSelectedFile({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
      });
      if (file.size > 300 * 1024) {
        pushToast('Metadata stored locally (large file preview omitted for browser storage limit).', 'info');
      }
    }
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !patientId) {
      setFormError('Document title and linked patient are required.');
      return;
    }
    addDocument({
      patientId,
      title: title.trim(),
      category,
      fileName: selectedFile?.name || `${title.trim().toLowerCase().replace(/\s+/g, '_')}.pdf`,
      fileType: selectedFile?.type || 'application/pdf',
      fileSizeBytes: selectedFile?.size || 48200,
      tags: tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      dataUrl: selectedFile?.dataUrl,
      notes: notes.trim() || undefined,
    });
    setShowUpload(false);
    setTitle('');
    setTags('');
    setNotes('');
    setSelectedFile(null);
    setFormError('');
  };

  const handleDownload = (doc: AdminDocument) => {
    if (doc.dataUrl) {
      const link = document.createElement('a');
      link.href = doc.dataUrl;
      link.download = doc.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    const pt = store.patients.find((p) => p.id === doc.patientId);
    const summary = [
      `MediAdmin AI — Document Record Summary (Demo)`,
      `Document ID: ${doc.id}`,
      `Title: ${doc.title}`,
      `Category: ${doc.category}`,
      `File Name: ${doc.fileName}`,
      `Patient: ${pt?.name || doc.patientId} (${doc.patientId})`,
      `Uploaded: ${doc.uploadedAt}`,
      `Tags: ${doc.tags.join(', ') || 'None'}`,
      `Notes: ${doc.notes || 'None'}`,
    ].join('\n');
    downloadTextFile(`${doc.fileName}.txt`, summary, 'text/plain;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Document Management
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Organize registration forms, insurance cards, consent documents, and billing receipts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPatientId(store.patients[0]?.id || '');
            setFormError('');
            setShowUpload(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6] whitespace-nowrap shrink-0"
        >
          <Upload className="h-4 w-4" />
          Upload Document
        </button>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, filename, patient, or tag..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0B63CE] focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | DocumentCategory)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#0B63CE] focus:outline-none self-start"
        >
          <option value="All">All Categories ({store.documents.length})</option>
          {DOC_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Document Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center text-sm text-slate-500">
          No matching documents found. Upload a new administrative file to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => {
            const pt = store.patients.find((p) => p.id === doc.patientId);
            return (
              <article
                key={doc.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#93C5FD]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0B63CE]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatBytes(doc.fileSizeBytes)}
                  </span>
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-slate-900">{doc.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {doc.category} · {doc.uploadedAt}
                </p>
                <p className="mt-2 text-xs text-slate-700">
                  Patient: <span className="font-medium">{pt?.name || doc.patientId}</span>
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">{doc.fileName}</p>
                {doc.tags.length > 0 && (
                  <p className="mt-2 text-[11px] text-slate-500">
                    {doc.tags.join(' · ')}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-end gap-1 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    title="View details"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B63CE]"
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(doc)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl animate-panel">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">Upload Administrative Document</h3>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit} className="mt-4 space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChange(e.dataTransfer.files?.[0]);
                }}
                className="cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center hover:border-[#0B63CE] hover:bg-[#EFF6FF]/40 transition-colors"
              >
                <Upload className="mx-auto h-6 w-6 text-[#0B63CE]" />
                <p className="mt-2 text-sm font-medium text-slate-800">
                  {selectedFile ? selectedFile.name : 'Click to browse or drag & drop a file'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedFile
                    ? `${formatBytes(selectedFile.size)} · Ready to attach`
                    : 'PDF, PNG, JPG, or TXT (stored locally in demo browser storage)'}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Document Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Signed Insurance Claim Form"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Linked Patient *</label>
                  <select
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                  >
                    {store.patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                  >
                    {DOC_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Tags (comma separated)</label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="intake, insurance, signed"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional administrative note..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
              </div>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6]"
                >
                  Save Document
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl animate-panel">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{previewDoc.title}</h3>
                <p className="text-xs text-slate-500">
                  {previewDoc.category} · {previewDoc.uploadedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {previewDoc.dataUrl && previewDoc.fileType.startsWith('image/') ? (
              <img
                src={previewDoc.dataUrl}
                alt={previewDoc.title}
                className="mt-4 max-h-64 w-full rounded-lg border border-slate-200 object-contain bg-slate-50"
              />
            ) : (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                <FileText className="mx-auto h-8 w-8 text-slate-400 mb-2" />
                <div className="font-mono text-slate-700">{previewDoc.fileName}</div>
                <div className="mt-1">{formatBytes(previewDoc.fileSizeBytes)}</div>
              </div>
            )}

            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Patient</dt>
                <dd className="font-medium text-slate-900">
                  {store.patients.find((p) => p.id === previewDoc.patientId)?.name || previewDoc.patientId}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Tags</dt>
                <dd className="text-slate-700">{previewDoc.tags.join(', ') || 'None'}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Notes</dt>
                <dd className="text-right text-slate-700">{previewDoc.notes || '—'}</dd>
              </div>
            </dl>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownload(previewDoc)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B63CE] px-4 py-2 text-xs font-medium text-white hover:bg-[#084FA6]"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        tone="danger"
        title="Delete document?"
        description="This administrative file entry will be removed from the document library."
        details={pendingDelete ? [{ label: 'Document', value: pendingDelete.title }] : undefined}
        confirmLabel="Delete Document"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteDocument(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
