import { useRef, useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { useBill } from '../../context/BillContext';
import { scanBill, fileToBase64 } from '../../hooks/useBillScanner';
import ErrorMessage from '../ui/ErrorMessage';
import { useHaptic } from '../../hooks/useHaptic';

export default function Step1Entry() {
  const { state, dispatch, nextStep } = useBill();
  const haptic = useHaptic();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Clean up blob URL when component unmounts or preview changes
  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  function setFile(file: File) {
    setSelectedFile(file);
    setError(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
  }

  const onDrop = useCallback((accepted: File[]) => {
    if (accepted[0]) {
      haptic();
      setFile(accepted[0]);
    }
  }, [haptic]);

  const hasItems = state.items.length > 0;

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    maxFiles: 1,
    noClick: true, // we control clicks manually via fileInputRef
  });

  function handleScanClick() {
    haptic();
    fileInputRef.current?.click();
  }

  function handleManual() {
    haptic();
    dispatch({ type: 'SET_ENTRY_MODE', mode: 'manual' });
    nextStep();
  }

  // El usuario volvió al paso 1 desde el stepper: ya hay ítems registrados.
  // Continuar NO toca entryMode, para no marcar como "manual" una cuenta escaneada.
  function handleKeepItems() {
    haptic();
    nextStep();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFile(file);
  }

  function handleRetake() {
    // Clean up the blob URL from memory before clearing preview
    if (preview) {
      URL.revokeObjectURL(preview);
    }
    setPreview(null);
    setSelectedFile(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleUsePhoto() {
    if (!selectedFile) return;
    setIsLoading(true);
    setError(null);
    try {
      const { base64, mediaType } = await fileToBase64(selectedFile);
      dispatch({ type: 'SET_ORIGINAL_IMAGE', image: base64 });
      const { items } = await scanBill(base64, mediaType);
      dispatch({ type: 'SET_ITEMS', items });
      dispatch({ type: 'SET_ENTRY_MODE', mode: 'scan' });
      haptic([50, 30, 50]);
      nextStep();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo leer la factura. Intenta de nuevo o ingresa manualmente.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div
      className="flex flex-col flex-1 px-4 py-8 gap-6"
      style={{ background: 'var(--gradient-radial)' }}
      {...(preview || isLoading ? {} : getRootProps())}
    >
      {/* Header */}
      <div className="text-center pt-4">
        <div className="text-5xl mb-4">🧾</div>
        <h1 className="text-4xl font-display font-bold" style={{ color: 'var(--color-white)' }}>
          SplitBill
        </h1>
        <p className="text-sm mt-2" style={{ color: 'var(--color-muted)' }}>
          Divide la cuenta del restaurante fácilmente
        </p>
      </div>

      {/* Aviso al volver al paso 1: la foto no se conserva, pero los ítems sí */}
      {hasItems && !preview && !isLoading && (
        <div
          className="rounded-2xl border p-4 flex flex-col gap-3"
          style={{
            borderColor: 'rgb(var(--color-purple-rgb) / 0.4)',
            backgroundColor: 'rgb(var(--color-purple-rgb) / 0.08)',
          }}
        >
          <div className="flex gap-3">
            <span className="text-xl leading-none shrink-0">🔒</span>
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--color-white)' }}>
                La foto no se guarda
              </p>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                Por seguridad, la imagen de tu factura se borra al salir de este paso.{' '}
                {state.items.length === 1
                  ? 'Tu ítem sigue registrado'
                  : `Tus ${state.items.length} ítems siguen registrados`}
                : puedes continuar sin volver a escanear.
              </p>
            </div>
          </div>
          <button
            onClick={handleKeepItems}
            className="w-full py-3 rounded-2xl font-bold active:opacity-80 transition-opacity"
            style={{ backgroundColor: 'var(--color-purple)', color: 'var(--color-white)' }}
          >
            Continuar con mis ítems →
          </button>
        </div>
      )}

      {/* Drag & drop zone + botones */}
      {!preview && !isLoading && (
        <>
          <button
            type="button"
            onClick={handleScanClick}
            className="border-2 border-dashed rounded-2xl py-10 px-4 flex flex-col items-center gap-3 transition-all w-full active:opacity-80"
            style={{
              borderColor: isDragActive ? 'var(--color-purple)' : 'rgb(var(--color-purple-rgb) / 0.3)',
              backgroundColor: isDragActive ? 'rgb(var(--color-purple-rgb) / 0.08)' : 'rgb(var(--color-purple-rgb) / 0.04)',
            }}
          >
            <input {...getInputProps()} />
            <span className="text-4xl">{isDragActive ? '📂' : '📷'}</span>
            <div>
              <p className="text-base font-semibold text-center" style={{ color: 'var(--color-white)' }}>
                {isDragActive
                  ? 'Suelta la imagen aquí'
                  : hasItems
                    ? 'Escanear otra factura'
                    : 'Toca para subir o tomar foto'}
              </p>
              <p className="text-xs text-center mt-1" style={{ color: 'var(--color-muted)' }}>
                {hasItems
                  ? 'Reemplaza los ítems que ya tienes'
                  : 'También puedes arrastrar una imagen aquí'}
              </p>
            </div>
          </button>

          <button
            onClick={handleManual}
            className="w-full py-4 rounded-full font-semibold text-lg border-2 active:opacity-80 transition-opacity"
            style={{ borderColor: 'var(--color-purple)', color: 'var(--color-purple)', backgroundColor: 'transparent' }}
          >
            ✏️ Ingresar manualmente
          </button>
        </>
      )}

      {/* Skeleton loader */}
      {isLoading && (
        <div className="flex flex-col items-center gap-5 py-8">
          <div className="w-full flex flex-col gap-3 mb-2">
            {[1, 2, 3].map(i => (
              <div
                key={i}
                className="h-12 rounded-2xl animate-pulse"
                style={{ backgroundColor: 'var(--color-surface)', opacity: 1 - (i - 1) * 0.2 }}
              />
            ))}
          </div>
          <div
            className="w-12 h-12 rounded-full border-4 animate-spin"
            style={{ borderColor: 'var(--color-muted-surface)', borderTopColor: 'var(--color-purple)' }}
          />
          <div className="text-center">
            <p className="font-semibold" style={{ color: 'var(--color-white)' }}>Leyendo tu factura...</p>
            <p className="text-sm mt-1" style={{ color: 'var(--color-muted)' }}>Esto puede tomar unos segundos</p>
          </div>
        </div>
      )}

      {/* Preview */}
      {preview && !isLoading && (
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'rgb(var(--color-white-rgb) / 0.1)' }}>
            <img src={preview} alt="Vista previa" className="w-full object-contain max-h-64" />
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleRetake}
              className="flex-1 py-3 rounded-2xl font-semibold border active:opacity-70 transition-opacity"
              style={{ borderColor: 'var(--color-muted-surface)', color: 'var(--color-muted)', backgroundColor: 'transparent' }}
            >
              🔄 Retomar
            </button>
            <button
              onClick={handleUsePhoto}
              className="flex-1 py-3 rounded-2xl font-bold active:opacity-80 transition-opacity shadow-navy-sm"
              style={{ backgroundColor: 'var(--color-purple)', color: 'var(--color-white)' }}
            >
              ✅ Usar esta foto
            </button>
          </div>
        </div>
      )}

      {error && (
        <ErrorMessage
          message={error}
          action={{ label: 'Ingresar manualmente', onClick: handleManual }}
        />
      )}

      {/* Sin capture="environment" A PROPÓSITO. Ese atributo abre la cámara de una
          vez, pero al hacerlo SUPRIME la opción de galería: el usuario que ya tomó
          la foto fuera de la app se queda sin forma de subirla. Sin el atributo, el
          móvil ofrece las dos (tomar foto / fototeca), que es justo lo que promete
          el texto del botón. No volver a añadirlo. */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
