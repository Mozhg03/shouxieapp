(function () {
  'use strict';

  // ===== State =====
  const state = {
    color: '#1a1a1a',
    size: 4,
    isDrawing: false,
    lastX: 0,
    lastY: 0,
    hasDrawn: false,
    // 用于平滑绘制
    points: [],
  };

  // ===== DOM =====
  const canvas = document.getElementById('signatureCanvas');
  const ctx = canvas.getContext('2d');
  const placeholder = document.getElementById('placeholder');
  const guideLine = document.getElementById('guideLine');
  const guideToggleBtn = document.getElementById('guideToggleBtn');
  const undoBtn = document.getElementById('undoBtn');
  const clearBtn = document.getElementById('clearBtn');
  const exportBtn = document.getElementById('exportBtn');
  const toast = document.getElementById('toast');

  // ===== Guide Line Toggle =====
  let showGuide = true;

  guideToggleBtn.addEventListener('click', function () {
    showGuide = !showGuide;
    guideLine.classList.toggle('hidden', !showGuide);
    this.classList.toggle('active-tool', showGuide);
  });

  // ===== Canvas 尺寸自适应 =====
  let dpr = 1;

  function resizeCanvas() {
    const wrapper = canvas.parentElement;
    const rect = wrapper.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;

    const w = rect.width;
    const h = rect.height;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';

    ctx.scale(dpr, dpr);

    // 恢复绘制风格
    ctx.strokeStyle = state.color;
    ctx.lineWidth = state.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 重绘历史
    redrawHistory();
  }

  // ===== History (Undo) =====
  let history = [];
  const MAX_HISTORY = 50;

  function saveState() {
    if (!state.hasDrawn) return;
    history.push(canvas.toDataURL());
    if (history.length > MAX_HISTORY) {
      history.shift();
    }
  }

  function redrawHistory() {
    if (history.length === 0) {
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      state.hasDrawn = false;
      updatePlaceholder();
      return;
    }
    const img = new Image();
    img.onload = function () {
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.drawImage(img, 0, 0, canvas.width / dpr, canvas.height / dpr);
      state.hasDrawn = true;
      updatePlaceholder();
    };
    img.src = history[history.length - 1];
  }

  // ===== Placeholder =====
  function updatePlaceholder() {
    placeholder.classList.toggle('hidden', state.hasDrawn);
  }

  // ===== Drawing — 触摸 / 鼠标统一接口 =====
  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  function startDraw(e) {
    e.preventDefault();
    const pos = getPos(e);
    state.isDrawing = true;
    state.lastX = pos.x;
    state.lastY = pos.y;
    state.points = [pos];

    // 开始书写时自动隐藏参考线
    guideLine.classList.add('hidden');
  }

  function draw(e) {
    e.preventDefault();
    if (!state.isDrawing) return;

    const pos = getPos(e);
    state.points.push(pos);

    ctx.strokeStyle = state.color;
    ctx.lineWidth = state.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 用二次贝塞尔曲线平滑连接
    const len = state.points.length;
    if (len === 2) {
      // 只有两个点时画直线
      ctx.beginPath();
      ctx.moveTo(state.points[0].x, state.points[0].y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    } else if (len > 2) {
      const p0 = state.points[len - 3];
      const p1 = state.points[len - 2];
      const p2 = state.points[len - 1];
      const mid1 = {
        x: (p0.x + p1.x) / 2,
        y: (p0.y + p1.y) / 2,
      };
      ctx.beginPath();
      ctx.moveTo(mid1.x, mid1.y);
      ctx.quadraticCurveTo(p1.x, p1.y, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
      ctx.stroke();
    }

    state.lastX = pos.x;
    state.lastY = pos.y;
    state.hasDrawn = true;
    updatePlaceholder();
  }

  function endDraw(e) {
    e.preventDefault();
    if (!state.isDrawing) return;
    state.isDrawing = false;

    // 保存快照用于撤销
    if (state.hasDrawn) {
      saveState();
    }
  }

  // ===== 事件绑定 =====
  // 触摸事件
  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove', draw, { passive: false });
  canvas.addEventListener('touchend', endDraw, { passive: false });
  canvas.addEventListener('touchcancel', endDraw, { passive: false });

  // 鼠标事件（PC 调试）
  canvas.addEventListener('mousedown', startDraw);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', endDraw);
  canvas.addEventListener('mouseleave', endDraw);

  // ===== 颜色选择 =====
  const colorBtns = document.querySelectorAll('.color-btn');
  colorBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      colorBtns.forEach((b) => b.classList.remove('active'));
      this.classList.add('active');
      state.color = this.dataset.color;
      ctx.strokeStyle = state.color;
    });
  });

  // ===== 粗细选择 =====
  const sizeBtns = document.querySelectorAll('.size-btn');
  sizeBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      sizeBtns.forEach((b) => b.classList.remove('active'));
      this.classList.add('active');
      state.size = parseInt(this.dataset.size, 10);
      ctx.lineWidth = state.size;
    });
  });

  // ===== 撤销 =====
  undoBtn.addEventListener('click', function () {
    if (history.length === 0) return;
    history.pop();
    state.hasDrawn = history.length > 0;
    redrawHistory();
    showToast('已撤销');
  });

  // ===== 清除 =====
  clearBtn.addEventListener('click', function () {
    if (!state.hasDrawn && history.length === 0) return;
    history = [];
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    state.hasDrawn = false;
    updatePlaceholder();
    // 清除时恢复参考线
    guideLine.classList.toggle('hidden', !showGuide);
    showToast('已清除');
  });

  // ===== 导出 PNG（透明背景） =====
  exportBtn.addEventListener('click', function () {
    if (!state.hasDrawn) {
      showToast('请先书写签名');
      return;
    }

    // 计算签名实际边界
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    let minX = canvas.width, minY = canvas.height;
    let maxX = 0, maxY = 0;

    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const alpha = data[(y * canvas.width + x) * 4 + 3];
        if (alpha > 30) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    // 如果没找到内容（安全兜底）
    if (maxX < minX || maxY < minY) {
      showToast('未检测到有效笔迹');
      return;
    }

    // 加一些内边距 (20px at dpr scale)
    const pad = 20 * dpr;
    const cropW = maxX - minX + pad * 2;
    const cropH = maxY - minY + pad * 2;
    const cropX = Math.max(0, minX - pad);
    const cropY = Math.max(0, minY - pad);

    // 创建裁剪后的透明 PNG
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = cropW;
    exportCanvas.height = cropH;
    const ectx = exportCanvas.getContext('2d');

    // 透明背景 — 不填充任何内容
    ectx.drawImage(
      canvas,
      cropX, cropY, cropW, cropH,
      0, 0, cropW, cropH
    );

    // 生成数据 URL 并下载
    const link = document.createElement('a');
    link.download = 'signature_' + Date.now() + '.png';
    link.href = exportCanvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('✅ 签名已保存为 PNG');
  });

  // ===== Toast =====
  let toastTimer = null;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2000);
  }

  // ===== 窗口尺寸变化 =====
  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 200);
  });

  // 初始化
  resizeCanvas();

  // ===== 键盘快捷键 =====
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      e.preventDefault();
      undoBtn.click();
    }
    if (e.key === 'Escape') {
      clearBtn.click();
    }
  });
})();
