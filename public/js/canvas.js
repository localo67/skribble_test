// Canvas drawing module
// Canvas references are set up lazily when game starts
let canvas, ctx, toolbar;

const COLORS = [
  '#FFFFFF', '#C1C1C1', '#EF130B', '#FF7100', '#FFE400', '#00CC00',
  '#00B2FF', '#231FD3', '#A300BA', '#D37CAA', '#A0522D', '#000000',
  '#505050', '#740B07', '#C23800', '#E8A200', '#005510', '#00569E',
  '#0E0865', '#550069', '#A75574', '#63300D', '#FFB8DE'
];

const BRUSH_SIZES = [
  { label: 'S', size: 3 },
  { label: 'M', size: 8 },
  { label: 'L', size: 16 },
  { label: 'XL', size: 30 }
];

let currentColor = '#000000';
let currentSize = 8;
let currentTool = 'pen';
let isDrawing = false;
let lastX = 0;
let lastY = 0;
let canDraw = false;
let strokeHistory = [];
let currentStroke = [];
let canvasInitialized = false;

function initCanvas() {
  if (canvasInitialized) return;
  canvasInitialized = true;

  canvas = document.getElementById('drawCanvas');
  ctx = canvas.getContext('2d');
  toolbar = document.getElementById('toolbar');

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Build color palette
  const colorPalette = document.getElementById('colorPalette');
  COLORS.forEach(color => {
    const swatch = document.createElement('div');
    swatch.className = `color-swatch ${color === currentColor ? 'selected' : ''}`;
    swatch.style.background = color;
    if (color === '#FFFFFF') {
      swatch.style.border = '2px solid #484f58';
    }
    swatch.addEventListener('click', () => {
      document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
      swatch.classList.add('selected');
      currentColor = color;
      if (currentTool === 'eraser') {
        setTool('pen');
      }
    });
    colorPalette.appendChild(swatch);
  });

  // Build brush sizes
  const brushSizesEl = document.getElementById('brushSizes');
  BRUSH_SIZES.forEach(bs => {
    const btn = document.createElement('div');
    btn.className = `brush-size ${bs.size === currentSize ? 'selected' : ''}`;
    btn.style.width = Math.max(12, bs.size) + 'px';
    btn.style.height = Math.max(12, bs.size) + 'px';
    btn.title = bs.label;
    btn.addEventListener('click', () => {
      document.querySelectorAll('.brush-size').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      currentSize = bs.size;
    });
    brushSizesEl.appendChild(btn);
  });

  // Tool buttons
  document.getElementById('toolPen').addEventListener('click', () => setTool('pen'));
  document.getElementById('toolEraser').addEventListener('click', () => setTool('eraser'));
  document.getElementById('toolFill').addEventListener('click', () => setTool('fill'));

  document.getElementById('toolUndo').addEventListener('click', () => {
    if (!canDraw) return;
    undoStroke();
    socket.emit('undoDraw');
  });

  document.getElementById('toolClear').addEventListener('click', () => {
    if (!canDraw) return;
    clearCanvas();
    socket.emit('clearCanvas');
  });

  // Canvas events
  canvas.addEventListener('mousedown', startDraw);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', stopDraw);
  canvas.addEventListener('mouseleave', stopDraw);

  // Touch support
  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove', draw, { passive: false });
  canvas.addEventListener('touchend', stopDraw);
}

function setTool(tool) {
  currentTool = tool;
  document.querySelectorAll('.tool-btn[data-tool]').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector(`.tool-btn[data-tool="${tool}"]`);
  if (btn) btn.classList.add('active');
}

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  if (e.touches) {
    return {
      x: (e.touches[0].clientX - rect.left) * scaleX,
      y: (e.touches[0].clientY - rect.top) * scaleY
    };
  }

  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY
  };
}

function startDraw(e) {
  if (!canDraw) return;
  e.preventDefault();

  const pos = getPos(e);

  if (currentTool === 'fill') {
    floodFill(Math.round(pos.x), Math.round(pos.y), currentColor);
    socket.emit('draw', { type: 'fill', x: pos.x, y: pos.y, color: currentColor });
    return;
  }

  isDrawing = true;
  lastX = pos.x;
  lastY = pos.y;
  currentStroke = [];

  const drawData = {
    type: 'start',
    x: pos.x,
    y: pos.y,
    color: currentTool === 'eraser' ? '#FFFFFF' : currentColor,
    size: currentTool === 'eraser' ? currentSize * 2 : currentSize
  };

  currentStroke.push(drawData);
  socket.emit('draw', drawData);

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, drawData.size / 2, 0, Math.PI * 2);
  ctx.fillStyle = drawData.color;
  ctx.fill();
}

function draw(e) {
  if (!isDrawing || !canDraw) return;
  e.preventDefault();

  const pos = getPos(e);
  const color = currentTool === 'eraser' ? '#FFFFFF' : currentColor;
  const size = currentTool === 'eraser' ? currentSize * 2 : currentSize;

  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();

  const drawData = { type: 'draw', x: pos.x, y: pos.y, lastX, lastY, color, size };
  currentStroke.push(drawData);
  socket.emit('draw', drawData);

  lastX = pos.x;
  lastY = pos.y;
}

function stopDraw() {
  if (!isDrawing) return;
  isDrawing = false;

  if (currentStroke.length > 0) {
    strokeHistory.push([...currentStroke]);
    currentStroke = [];
  }
}

function undoStroke() {
  if (strokeHistory.length === 0) return;
  strokeHistory.pop();
  redrawCanvas();
}

function redrawCanvas() {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  strokeHistory.forEach(stroke => {
    stroke.forEach(action => {
      if (action.type === 'start') {
        ctx.beginPath();
        ctx.arc(action.x, action.y, action.size / 2, 0, Math.PI * 2);
        ctx.fillStyle = action.color;
        ctx.fill();
      } else if (action.type === 'draw') {
        ctx.beginPath();
        ctx.strokeStyle = action.color;
        ctx.lineWidth = action.size;
        ctx.moveTo(action.lastX, action.lastY);
        ctx.lineTo(action.x, action.y);
        ctx.stroke();
      } else if (action.type === 'fill') {
        floodFill(Math.round(action.x), Math.round(action.y), action.color);
      }
    });
  });
}

function clearCanvas() {
  if (!ctx) return;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  strokeHistory = [];
  currentStroke = [];
}

function floodFill(startX, startY, fillColor) {
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;

  const startIdx = (startY * width + startX) * 4;
  const startR = data[startIdx];
  const startG = data[startIdx + 1];
  const startB = data[startIdx + 2];

  const temp = document.createElement('canvas').getContext('2d');
  temp.fillStyle = fillColor;
  temp.fillRect(0, 0, 1, 1);
  const fillData = temp.getImageData(0, 0, 1, 1).data;
  const fillR = fillData[0];
  const fillG = fillData[1];
  const fillB = fillData[2];

  if (startR === fillR && startG === fillG && startB === fillB) return;

  const tolerance = 30;
  const stack = [[startX, startY]];
  const visited = new Uint8Array(width * height);

  function colorMatch(idx) {
    return Math.abs(data[idx] - startR) <= tolerance &&
           Math.abs(data[idx + 1] - startG) <= tolerance &&
           Math.abs(data[idx + 2] - startB) <= tolerance;
  }

  while (stack.length > 0) {
    const [x, y] = stack.pop();
    const pixelIdx = y * width + x;
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    if (visited[pixelIdx]) continue;
    const dataIdx = pixelIdx * 4;
    if (!colorMatch(dataIdx)) continue;
    visited[pixelIdx] = 1;
    data[dataIdx] = fillR;
    data[dataIdx + 1] = fillG;
    data[dataIdx + 2] = fillB;
    data[dataIdx + 3] = 255;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  ctx.putImageData(imageData, 0, 0);
}

function handleRemoteDraw(data) {
  if (data.type === 'start') {
    ctx.beginPath();
    ctx.arc(data.x, data.y, data.size / 2, 0, Math.PI * 2);
    ctx.fillStyle = data.color;
    ctx.fill();
  } else if (data.type === 'draw') {
    ctx.beginPath();
    ctx.strokeStyle = data.color;
    ctx.lineWidth = data.size;
    ctx.moveTo(data.lastX, data.lastY);
    ctx.lineTo(data.x, data.y);
    ctx.stroke();
  } else if (data.type === 'fill') {
    floodFill(Math.round(data.x), Math.round(data.y), data.color);
  }
}

function enableDrawing() {
  canDraw = true;
  if (toolbar) toolbar.classList.remove('hidden');
  if (canvas) canvas.style.cursor = 'crosshair';
}

function disableDrawing() {
  canDraw = false;
  isDrawing = false;
  if (toolbar) toolbar.classList.add('hidden');
  if (canvas) canvas.style.cursor = 'default';
}
