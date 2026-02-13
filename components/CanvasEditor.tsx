import React, { useRef, useEffect, useState, useCallback } from 'react';
import { BrushSettings } from '../types';

interface CanvasEditorProps {
  imageSrc: string;
  width: number;
  height: number;
  brushSettings: BrushSettings;
  onExport: (dataUrl: string) => void;
  className?: string;
}

export const CanvasEditor: React.FC<CanvasEditorProps> = ({
  imageSrc,
  width,
  height,
  brushSettings,
  onExport,
  className = ''
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [ctx, setCtx] = useState<CanvasRenderingContext2D | null>(null);
  const [imgElement, setImgElement] = useState<HTMLImageElement | null>(null);
  const [scale, setScale] = useState(1);

  // Initialize Canvas and Load Image
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    setCtx(context);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageSrc;
    img.onload = () => {
      setImgElement(img);
      // Fit image to max dimensions while maintaining aspect ratio if needed, 
      // but here we assume the parent controls width/height or we fit to container.
      // For editing precision, we draw at natural size or scaled size?
      // Let's draw at natural size internal resolution, but display via CSS.
      
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      context.drawImage(img, 0, 0);
    };
  }, [imageSrc]);

  // Handle Brush Settings
  useEffect(() => {
    if (!ctx) return;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = brushSettings.size;
    ctx.strokeStyle = brushSettings.color; 
    // Usually for mask we want semi-transparent to see what's under, 
    // but for the API "replace green with background", opaque green is often clearer for the model.
    // Let's use a slight transparency for UX, but we might need to be careful.
    // Actually, opaque is safer for "remove this exact area".
    ctx.globalAlpha = 0.6; 
    if (brushSettings.isErasing) {
       ctx.globalCompositeOperation = 'destination-out';
    } else {
       ctx.globalCompositeOperation = 'source-over';
    }
  }, [brushSettings, ctx]);

  // Drawing Handlers
  const getCoordinates = (event: React.MouseEvent | React.TouchEvent) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    
    // Calculate scale ratio between displayed size and actual canvas size
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;

    let clientX, clientY;
    if ('touches' in event) {
      clientX = event.touches[0].clientX;
      clientY = event.touches[0].clientY;
    } else {
      clientX = (event as React.MouseEvent).clientX;
      clientY = (event as React.MouseEvent).clientY;
    }

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!ctx) return;
    setIsDrawing(true);
    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !ctx) return;
    e.preventDefault(); // Prevent scrolling on touch
    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing || !ctx) return;
    ctx.closePath();
    setIsDrawing(false);
    exportCanvas();
  };

  const exportCanvas = useCallback(() => {
    if (canvasRef.current) {
      // We export the full composite image (Background + Green Mask)
      onExport(canvasRef.current.toDataURL('image/png'));
    }
  }, [onExport]);

  // Expose a reset method? Or parent changes imageSrc to reset.
  // If we want to clear just the mask, we'd need a layered canvas approach.
  // For simplicity: Reloading the image clears the mask (because we redraw img).
  const clearMask = () => {
    if (!ctx || !imgElement || !canvasRef.current) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1.0;
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    ctx.drawImage(imgElement, 0, 0);
    // Reset brush settings after clear
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = brushSettings.size;
    ctx.strokeStyle = brushSettings.color;
    exportCanvas();
  };

  // Expose clearMask via a ref or prop?
  // Let's trigger a re-render/effect if a prop changes? 
  // Easier: Parent passes a "version" prop or similar, but for now we just rely on parent resetting logic if needed.
  // Or we add a "clear" button inside this component? No, keep UI separated.
  // We'll add an imperative handle pattern if strictly needed, but let's stick to simple props.
  // Actually, let's expose a clear function to the parent via useImperativeHandle if we were using forwarded refs.
  // Alternative: Listen to a `resetTrigger` prop.
  
  // Actually, simpler: The parent can just remount this component to reset.

  return (
    <div className={`relative overflow-hidden shadow-2xl rounded-lg border border-slate-700 bg-slate-900 ${className}`}>
        <canvas
            ref={canvasRef}
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
            className="block max-w-full h-auto cursor-crosshair touch-none"
            style={{ maxHeight: '70vh' }}
        />
        {/* Helper text overlay if empty? No, handled by parent */}
    </div>
  );
};
