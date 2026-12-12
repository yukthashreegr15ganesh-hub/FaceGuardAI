import { useRef, useState } from 'react';
import { Image as ImageIcon, UploadCloud } from 'lucide-react';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ACCEPTED_EXT_REGEX = /\.(jpe?g|png|webp)$/i;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  const validMime = ACCEPTED_TYPES.includes(file.type);
  const validExt = ACCEPTED_EXT_REGEX.test(file.name || '');
  if (!validMime && !validExt) {
    return `Unsupported file format (${file.name}). Please upload JPG, JPEG, PNG, or WEBP.`;
  }
  if (file.size === 0) {
    return `File "${file.name}" is empty.`;
  }
  if (file.size > MAX_FILE_BYTES) {
    return `File "${file.name}" exceeds the 10 MB upload limit.`;
  }
  return null;
}

export default function UploadDropzone({
  multiple = false,
  onFilesSelected,
  onError,
  label = 'Drop an image here or click to browse',
  helper = 'Supports JPG, JPEG, PNG, WEBP up to 10 MB',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const processFiles = (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const valid = [];
    const errors = [];
    for (const f of files) {
      const err = validateImageFile(f);
      if (err) {
        errors.push(err);
      } else {
        valid.push(f);
      }
    }
    if (errors.length > 0 && onError) {
      onError(errors.join(' '));
    }
    if (valid.length > 0) {
      onFilesSelected(multiple ? valid : valid[0]);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        processFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
        dragging
          ? 'border-cyan-500 bg-cyan-50/70 shadow-glow'
          : 'border-slate-300 hover:border-indigo-400 bg-gradient-to-br from-white via-sky-50/40 to-purple-50/40'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        multiple={multiple}
        aria-label={multiple ? 'Upload images' : 'Upload image'}
        className="hidden"
        onChange={(e) => {
          processFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white flex items-center justify-center shadow-md mb-4">
        {multiple ? <ImageIcon className="w-7 h-7" /> : <UploadCloud className="w-7 h-7" />}
      </div>
      <p className="text-base font-semibold text-slate-800">{label}</p>
      <p className="text-sm text-slate-500 mt-1">{helper}</p>
    </div>
  );
}
