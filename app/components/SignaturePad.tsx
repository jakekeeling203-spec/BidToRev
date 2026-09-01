"use client";

import { useEffect, useRef, useState } from "react";

type SignaturePadProps = { onChange: (dataUrl: string | null) => void };
type Point = { x: number; y: number };

export default function SignaturePad({ onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef(false);
  const pointsRef = useRef<Point[]>([]);
  const [hasDrawn, setHasDrawn] = useState(false);

  function configureCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const context = canvas.getContext("2d");
    if (context) {
      context.scale(ratio, ratio);
      context.lineWidth = 2.25;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.strokeStyle = "#17231f";
    }
  }

  useEffect(() => {
    configureCanvas();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      configureCanvas();
      drawingRef.current = false;
      pointsRef.current = [];
      setHasDrawn(false);
      onChange(null);
    });
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pointFromEvent(event: React.PointerEvent<HTMLCanvasElement>): Point | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function strokeLatestSegment(context: CanvasRenderingContext2D, points: Point[]) {
    if (points.length < 3) {
      const [first, second] = points;
      if (!second) return;
      context.beginPath();
      context.moveTo(first.x, first.y);
      context.lineTo(second.x, second.y);
      context.stroke();
      return;
    }
    const [p0, p1, p2] = points.slice(-3);
    const midPrev = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
    const midNext = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    context.beginPath();
    context.moveTo(midPrev.x, midPrev.y);
    context.quadraticCurveTo(p1.x, p1.y, midNext.x, midNext.y);
    context.stroke();
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    canvasRef.current?.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const point = pointFromEvent(event);
    pointsRef.current = point ? [point] : [];
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    event.preventDefault();
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    const point = pointFromEvent(event);
    if (!canvas || !context || !point) return;
    pointsRef.current.push(point);
    strokeLatestSegment(context, pointsRef.current);
    if (!hasDrawn) setHasDrawn(true);
  }

  function stopDrawing() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    pointsRef.current = [];
    if (canvasRef.current) onChange(canvasRef.current.toDataURL("image/png"));
  }

  function restart() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) {
      context.save();
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.restore();
    }
    drawingRef.current = false;
    pointsRef.current = [];
    setHasDrawn(false);
    onChange(null);
  }

  return <div className="signature-pad" ref={containerRef}><canvas ref={canvasRef} className="signature-pad-canvas" onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={stopDrawing} onPointerLeave={stopDrawing} onPointerCancel={stopDrawing} />{!hasDrawn && <span className="signature-pad-hint">Sign here</span>}<button type="button" className="signature-pad-clear" onClick={restart}>Start over</button></div>;
}
