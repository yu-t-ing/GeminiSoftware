import React, { useState, useRef, useCallback } from 'react';
import { Eraser, Upload, Download, RefreshCw, AlertCircle, Image as ImageIcon, Zap, Check } from 'lucide-react';
import { removeWatermark } from './services/geminiService';
import { Button } from './components/Button';
import { CanvasEditor } from './components/CanvasEditor';
import { AppState, BrushSettings } from './types';

function App() {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [maskedImage, setMaskedImage] = useState<string | null>(null); // The image + green mask
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [brushSize, setBrushSize] = useState(20);
  
  // Helper to force remount of canvas to clear mask
  const [editorVersion, setEditorVersion] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError("Please upload a valid image file (PNG, JPG, WebP).");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setOriginalImage(e.target.result as string);
        setMaskedImage(e.target.result as string); // Initially, masked = original
        setAppState(AppState.EDITING);
        setError(null);
        setResultImage(null);
        setEditorVersion(v => v + 1);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportMask = useCallback((dataUrl: string) => {
    setMaskedImage(dataUrl);
  }, []);

  const handleClearMask = () => {
    setEditorVersion(v => v + 1);
    // Reset masked image to original
    if (originalImage) {
      setMaskedImage(originalImage);
    }
  };

  const handleProcess = async () => {
    if (!maskedImage) return;

    setAppState(AppState.PROCESSING);
    setError(null);

    try {
      // Gemini call
      const result = await removeWatermark(maskedImage, "Remove the green highlighted watermark.");
      setResultImage(result);
      setAppState(AppState.COMPLETED);
    } catch (err) {
      console.error(err);
      setError("Failed to process image. The API might be busy or the image format is unsupported.");
      setAppState(AppState.ERROR);
    }
  };

  const handleReset = () => {
    setAppState(AppState.IDLE);
    setOriginalImage(null);
    setMaskedImage(null);
    setResultImage(null);
    setError(null);
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

  const handleDownload = () => {
    if (!resultImage) return;
    const link = document.createElement('a');
    link.href = resultImage;
    link.download = 'clearview-result.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-600 rounded-lg">
              <Eraser className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              ClearView AI
            </h1>
          </div>
          <div className="flex items-center space-x-4 text-sm text-slate-400">
             <span className="hidden sm:inline">Gemini 2.5 Flash Powered</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow p-4 sm:p-6 lg:p-8 flex flex-col items-center justify-center">
        
        {/* Error Message */}
        {error && (
          <div className="w-full max-w-2xl mb-6 p-4 bg-red-900/20 border border-red-500/50 rounded-lg flex items-center text-red-200">
            <AlertCircle className="w-5 h-5 mr-3 flex-shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Upload State */}
        {appState === AppState.IDLE && (
          <div className="text-center w-full max-w-xl">
             <div className="mb-10 space-y-4">
                <h2 className="text-4xl sm:text-5xl font-bold text-white tracking-tight">
                  Remove Watermarks <br/>
                  <span className="text-indigo-500">Instantly.</span>
                </h2>
                <p className="text-lg text-slate-400 max-w-md mx-auto">
                  Upload your image, highlight the text or logo, and let AI restore the background magically.
                </p>
             </div>

             <div 
                className="group relative w-full h-64 border-2 border-dashed border-slate-700 rounded-2xl bg-slate-900/50 hover:bg-slate-800/50 hover:border-indigo-500 transition-all cursor-pointer flex flex-col items-center justify-center"
                onClick={() => fileInputRef.current?.click()}
             >
                <div className="p-4 bg-slate-800 rounded-full mb-4 group-hover:scale-110 transition-transform duration-300 shadow-xl shadow-black/20">
                  <Upload className="w-8 h-8 text-indigo-400" />
                </div>
                <p className="text-slate-300 font-medium text-lg">Click to Upload Image</p>
                <p className="text-slate-500 text-sm mt-2">Supports JPG, PNG, WebP</p>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleFileUpload}
                />
             </div>
          </div>
        )}

        {/* Editing State */}
        {(appState === AppState.EDITING || appState === AppState.PROCESSING || appState === AppState.ERROR) && originalImage && (
          <div className="w-full max-w-6xl flex flex-col lg:flex-row gap-8 items-start">
            
            {/* Toolbar (Mobile Sticky / Desktop Side) */}
            <div className="w-full lg:w-64 flex flex-col gap-6 order-2 lg:order-1">
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-xl">
                 <h3 className="text-slate-100 font-semibold mb-4 flex items-center">
                    <Zap className="w-4 h-4 mr-2 text-indigo-400"/> Tools
                 </h3>
                 
                 <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
                        Brush Size
                      </label>
                      <input 
                        type="range" 
                        min="5" 
                        max="100" 
                        value={brushSize} 
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                       <Button 
                          variant="secondary" 
                          onClick={handleClearMask}
                          className="w-full text-sm"
                          title="Clear current selection"
                       >
                         Clear
                       </Button>
                       <Button 
                          variant="ghost" 
                          onClick={handleReset}
                          className="w-full text-sm text-red-400 hover:text-red-300 hover:bg-red-900/20"
                       >
                         Reset
                       </Button>
                    </div>
                 </div>
              </div>

              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-xl">
                <h3 className="text-slate-100 font-semibold mb-2">Instructions</h3>
                <ul className="text-sm text-slate-400 space-y-2 list-disc pl-4">
                  <li>Paint over the watermark or object you want to remove.</li>
                  <li>Ensure the green mask covers the entire object.</li>
                  <li>Click "Remove Watermark" to process.</li>
                </ul>
              </div>
              
              <Button 
                variant="primary" 
                onClick={handleProcess}
                isLoading={appState === AppState.PROCESSING}
                disabled={appState === AppState.PROCESSING}
                className="w-full py-4 text-lg shadow-indigo-500/25 shadow-2xl"
              >
                {appState === AppState.PROCESSING ? 'Removing...' : 'Remove Watermark'}
              </Button>
            </div>

            {/* Canvas Area */}
            <div className="flex-1 w-full order-1 lg:order-2 flex justify-center bg-slate-900/30 rounded-2xl border border-dashed border-slate-800 p-4 lg:p-8 min-h-[50vh]">
               <div className="relative">
                 <CanvasEditor 
                    key={`editor-${editorVersion}`} // Force remount to clear
                    imageSrc={originalImage} 
                    width={800} // Logical width, responsive via CSS
                    height={600}
                    brushSettings={{
                      size: brushSize,
                      color: '#00FF00', // Bright Green
                      isErasing: false
                    }}
                    onExport={handleExportMask}
                    className="mx-auto"
                 />
                 <div className="absolute top-4 left-4 pointer-events-none bg-black/60 backdrop-blur text-white text-xs px-3 py-1 rounded-full border border-white/10">
                    Original + Mask
                 </div>
               </div>
            </div>

          </div>
        )}

        {/* Completed State */}
        {appState === AppState.COMPLETED && resultImage && (
          <div className="w-full max-w-6xl animate-in fade-in zoom-in duration-500">
            <div className="flex flex-col items-center mb-8">
               <div className="inline-flex items-center justify-center p-3 bg-green-500/10 text-green-400 rounded-full mb-4">
                 <Check className="w-8 h-8" />
               </div>
               <h2 className="text-3xl font-bold text-white mb-2">Watermark Removed!</h2>
               <div className="flex space-x-4 mt-4">
                  <Button variant="primary" onClick={handleDownload} icon={<Download className="w-4 h-4" />}>
                    Download Image
                  </Button>
                  <Button variant="secondary" onClick={handleReset} icon={<RefreshCw className="w-4 h-4" />}>
                    Process Another
                  </Button>
               </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-900 p-6 rounded-2xl border border-slate-800">
               <div className="relative group rounded-xl overflow-hidden border border-slate-700">
                  <img src={originalImage || ''} alt="Original" className="w-full h-auto object-cover" />
                  <div className="absolute top-4 left-4 bg-black/70 backdrop-blur text-white text-xs px-3 py-1 rounded-full">
                    Original
                  </div>
               </div>
               <div className="relative group rounded-xl overflow-hidden border border-indigo-500/50 shadow-2xl shadow-indigo-900/20">
                  <img src={resultImage} alt="Processed" className="w-full h-auto object-cover" />
                  <div className="absolute top-4 left-4 bg-indigo-600/90 backdrop-blur text-white text-xs px-3 py-1 rounded-full shadow-lg">
                    Cleaned Result
                  </div>
               </div>
            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-slate-600 text-sm">
          <p>© {new Date().getFullYear()} ClearView AI. Powered by Google Gemini.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
