import React, { useRef, useEffect, useState } from 'react';
import { Eraser, Pen, Trash2, PaintBucket, Circle as CircleIcon, Square as SquareIcon, Droplets } from 'lucide-react';
import { COLORS, INITIAL_COLOR, INITIAL_PEN_WIDTH, PEN_WIDTHS } from '../constants';
import { Tool } from '../types';

interface CanvasBoardProps {
  onExport: (base64: string) => void;
  isLocked: boolean;
}

// Helper to convert hex to RGB
const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
};

export const CanvasBoard: React.FC<CanvasBoardProps> = ({ onExport, isLocked }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tempCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState(INITIAL_COLOR);
  const [width, setWidth] = useState(INITIAL_PEN_WIDTH);
  const [opacity, setOpacity] = useState(1);
  const [tool, setTool] = useState<Tool>(Tool.PEN);
  const [mainCtx, setMainCtx] = useState<CanvasRenderingContext2D | null>(null);
  const [tempCtx, setTempCtx] = useState<CanvasRenderingContext2D | null>(null);
  const [startPos, setStartPos] = useState<{x: number, y: number} | null>(null);

  // Initialize canvases
  useEffect(() => {
    const initCanvas = (canvas: HTMLCanvasElement) => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        return ctx;
      }
      return null;
    };

    if (canvasRef.current) {
      const ctx = initCanvas(canvasRef.current);
      if (ctx) {
        // Fill white background for main canvas
        const dpr = window.devicePixelRatio || 1;
        const rect = canvasRef.current.getBoundingClientRect();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, rect.width, rect.height);
        setMainCtx(ctx);
      }
    }

    if (tempCanvasRef.current) {
      const ctx = initCanvas(tempCanvasRef.current);
      setTempCtx(ctx);
    }
  }, []);

  // Update styles
  useEffect(() => {
    [mainCtx, tempCtx].forEach(ctx => {
      if (!ctx) return;
      ctx.strokeStyle = tool === Tool.ERASER ? '#FFFFFF' : color;
      ctx.lineWidth = width;
      // Eraser always 100% opacity to actually erase
      ctx.globalAlpha = tool === Tool.ERASER ? 1 : opacity;
    });
  }, [mainCtx, tempCtx, color, width, tool, opacity]);

  const getCoordinates = (event: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in event) {
      clientX = event.touches[0].clientX;
      clientY = event.touches[0].clientY;
    } else {
      clientX = (event as React.MouseEvent).clientX;
      clientY = (event as React.MouseEvent).clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const floodFill = (startX: number, startY: number, fillColorHex: string) => {
    if (!mainCtx || !canvasRef.current) return;
    
    const dpr = window.devicePixelRatio || 1;
    const canvas = canvasRef.current;
    const w = canvas.width;
    const h = canvas.height;
    
    // Get image data (unscaled)
    const imageData = mainCtx.getImageData(0, 0, w, h);
    const data = imageData.data;
    
    // Coordinates in physical pixels
    const pX = Math.round(startX * dpr);
    const pY = Math.round(startY * dpr);
    
    if (pX < 0 || pX >= w || pY < 0 || pY >= h) return;

    // Get target color
    const startPos = (pY * w + pX) * 4;
    const targetR = data[startPos];
    const targetG = data[startPos + 1];
    const targetB = data[startPos + 2];
    const targetA = data[startPos + 3];

    // Get fill color RGB
    const fillRgb = hexToRgb(fillColorHex);
    if (!fillRgb) return;
    const { r: fillR, g: fillG, b: fillB } = fillRgb;
    const fillA = Math.round(opacity * 255);

    // If color matches, return
    if (targetR === fillR && targetG === fillG && targetB === fillB && targetA === fillA) return;

    const matchStartColor = (pos: number) => {
      return data[pos] === targetR && 
             data[pos + 1] === targetG && 
             data[pos + 2] === targetB &&
             data[pos + 3] === targetA; // Check alpha too
    };

    const colorPixel = (pos: number) => {
      data[pos] = fillR;
      data[pos + 1] = fillG;
      data[pos + 2] = fillB;
      data[pos + 3] = fillA; 
    };

    // BFS Queue
    const queue = [[pX, pY]];
    
    // Helper to check if pixel has been visited/processed is tricky with raw data modification
    // We rely on color change. If fill color is same as target (guarded above), we'd loop.
    // To be safe with tolerance or same-color filling (e.g. replacing same color with different alpha?), we might need a visited array.
    // For simplicity, we assume color is different.
    
    while (queue.length > 0) {
      const [cx, cy] = queue.pop()!;
      const pos = (cy * w + cx) * 4;

      if (matchStartColor(pos)) {
        colorPixel(pos);

        if (cx > 0) queue.push([cx - 1, cy]);
        if (cx < w - 1) queue.push([cx + 1, cy]);
        if (cy > 0) queue.push([cx, cy - 1]);
        if (cy < h - 1) queue.push([cx, cy + 1]);
      }
    }

    mainCtx.putImageData(imageData, 0, 0);
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (isLocked || !mainCtx) return;
    
    const { x, y } = getCoordinates(e);

    if (tool === Tool.BUCKET) {
      e.preventDefault();
      floodFill(x, y, color);
      triggerExport();
      return;
    }

    e.preventDefault(); 
    setIsDrawing(true);
    setStartPos({ x, y });

    if (tool === Tool.PEN || tool === Tool.ERASER) {
      mainCtx.beginPath();
      mainCtx.moveTo(x, y);
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || isLocked) return;
    e.preventDefault();
    const { x, y } = getCoordinates(e);

    if (tool === Tool.PEN || tool === Tool.ERASER) {
      if (!mainCtx) return;
      mainCtx.lineTo(x, y);
      mainCtx.stroke();
    } else if (tool === Tool.CIRCLE || tool === Tool.SQUARE) {
      if (!tempCtx || !tempCanvasRef.current || !startPos) return;
      
      // Clear temp canvas
      const dpr = window.devicePixelRatio || 1;
      const rect = tempCanvasRef.current.getBoundingClientRect();
      tempCtx.clearRect(0, 0, rect.width, rect.height);
      
      tempCtx.beginPath();
      const width = x - startPos.x;
      const height = y - startPos.y;

      if (tool === Tool.SQUARE) {
        tempCtx.rect(startPos.x, startPos.y, width, height);
      } else {
        // Ellipse
        // radiusX, radiusY, rotation, startAngle, endAngle
        const radiusX = Math.abs(width / 2);
        const radiusY = Math.abs(height / 2);
        const centerX = startPos.x + width / 2;
        const centerY = startPos.y + height / 2;
        tempCtx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
      }
      tempCtx.stroke();
    }
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    
    if ((tool === Tool.CIRCLE || tool === Tool.SQUARE) && tempCtx && mainCtx && tempCanvasRef.current) {
      // Draw temp canvas onto main canvas
      const dpr = window.devicePixelRatio || 1;
      const rect = tempCanvasRef.current.getBoundingClientRect();
      mainCtx.drawImage(tempCanvasRef.current, 0, 0, rect.width, rect.height);
      
      // Clear temp
      tempCtx.clearRect(0, 0, rect.width, rect.height);
    } else if (mainCtx) {
      mainCtx.closePath();
    }

    setIsDrawing(false);
    setStartPos(null);
    triggerExport();
  };

  const triggerExport = () => {
    if (canvasRef.current) {
      onExport(canvasRef.current.toDataURL('image/png'));
    }
  };

  const clearCanvas = () => {
    if (!mainCtx || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const dpr = window.devicePixelRatio || 1;
    // Use resetTransform or absolute clear to ensure we get everything
    mainCtx.save();
    mainCtx.setTransform(1, 0, 0, 1, 0, 0);
    mainCtx.fillStyle = '#FFFFFF';
    mainCtx.fillRect(0, 0, canvas.width, canvas.height);
    mainCtx.restore();
    
    // Also clear temp
    if (tempCtx && tempCanvasRef.current) {
        const tCanvas = tempCanvasRef.current;
        tempCtx.save();
        tempCtx.setTransform(1, 0, 0, 1, 0, 0);
        tempCtx.clearRect(0, 0, tCanvas.width, tCanvas.height);
        tempCtx.restore();
    }
    
    triggerExport();
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-2xl mx-auto select-none">
      {/* Tools Container */}
      <div className={`bg-white rounded-xl shadow-sm border border-stone-200 p-3 flex flex-col gap-3 transition-opacity ${isLocked ? 'opacity-50 pointer-events-none' : ''}`}>
        
        {/* Row 1: Main Tools */}
        <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1">
                {[
                    { t: Tool.PEN, icon: <Pen size={18} />, label: 'Pen' },
                    { t: Tool.ERASER, icon: <Eraser size={18} />, label: 'Eraser' },
                    { t: Tool.BUCKET, icon: <PaintBucket size={18} />, label: 'Fill' },
                    { t: Tool.SQUARE, icon: <SquareIcon size={18} />, label: 'Square' },
                    { t: Tool.CIRCLE, icon: <CircleIcon size={18} />, label: 'Circle' },
                ].map((item) => (
                    <button 
                        key={item.t}
                        onClick={() => setTool(item.t)}
                        title={item.label}
                        className={`p-2 rounded-lg transition-all ${tool === item.t 
                            ? 'bg-stone-900 text-white shadow-md scale-105' 
                            : 'text-stone-400 hover:text-stone-700 hover:bg-stone-50'}`}
                    >
                        {item.icon}
                    </button>
                ))}
            </div>

            <div className="w-px h-8 bg-stone-100 mx-2" />

             {/* Widths */}
            <div className="flex items-center gap-2 bg-stone-50 rounded-lg p-1.5 border border-stone-100">
                {PEN_WIDTHS.map(w => (
                <button
                    key={w}
                    onClick={() => setWidth(w)}
                    className={`rounded-full bg-stone-900 transition-all ${width === w ? 'opacity-100 scale-110 shadow-sm' : 'opacity-20 hover:opacity-50'}`}
                    style={{ width: Math.max(8, w + 4), height: Math.max(8, w + 4) }}
                    title={`Width: ${w}px`}
                />
                ))}
            </div>
            
            <div className="w-px h-8 bg-stone-100 mx-2" />

            {/* Clear */}
            <button 
                onClick={clearCanvas}
                className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Clear Canvas"
            >
                <Trash2 size={18} />
            </button>
        </div>

        {/* Row 2: Colors & Opacity */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-100 pt-3">
            <div className="flex gap-1.5 flex-wrap">
                {COLORS.map(c => (
                    <button
                        key={c}
                        onClick={() => { if(tool === Tool.ERASER) setTool(Tool.PEN); setColor(c); }}
                        className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${color === c && tool !== Tool.ERASER ? 'border-stone-900 shadow-md scale-110' : 'border-transparent hover:border-stone-200'}`}
                        style={{ backgroundColor: c }}
                        title={c}
                    />
                ))}
            </div>

             <div className="flex items-center gap-2 pl-2 border-l border-stone-100">
                <Droplets size={16} className="text-stone-400" />
                <input 
                    type="range" 
                    min="10" 
                    max="100" 
                    value={opacity * 100} 
                    onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                    className="w-24 h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-stone-900"
                    title={`Opacity: ${Math.round(opacity * 100)}%`}
                />
             </div>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="relative w-full aspect-[4/3] bg-white rounded-xl shadow-lg border-2 border-stone-200 overflow-hidden cursor-crosshair touch-none">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block touch-none z-10"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
        {/* Overlay Canvas for Shapes Preview */}
        <canvas
            ref={tempCanvasRef}
            className="absolute inset-0 w-full h-full block touch-none z-20 pointer-events-none"
        />
      </div>
    </div>
  );
};
