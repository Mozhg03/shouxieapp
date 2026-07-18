(function () {
  'use strict';

  // ===== State =====
  const state = {
    mode: 'signature',        // 'signature' | 'longtext'
    color: '#1a1a1a',
    size: 4,
    isDrawing: false,
    hasDrawn: false,
    points: [],
    showGuide: true,
    lineSpacing: 36,          // 稿纸行距 (CSS px)
    longTextPageCount: 4,     // 长文模式画布高度 = 可视区高度 × 此倍数
  };

  // ===== DOM =====
  const canvas = document.getElementById('signatureCanvas');
  const ctx = canvas.getContext('2d');
  const canvasWrapper = document.getElementById('canvasWrapper');
  const placeholder = document.getElementById('placeholder');
  const guideLine = document.getElementById('guideLine');
  const ruledBg = document.getElementById('ruledBg');
  const guideToggleBtn = document.getElementById('guideToggleBtn');
  const undoBtn = document.getElementById('undoBtn');
  const clearBtn = document.getElementById('clearBtn');
  const exportBtn = document.getElementById('exportBtn');
  const toast = document.getElementById('toast');
  const modeBtns = document.querySelectorAll('.mode-btn');
  const scrollControls = document.getElementById('scrollControls');
  const scrollUpBtn = document.getElementById('scrollUpBtn');
  const scrollDownBtn = document.getElementById('scrollDownBtn');
  const scrollIndicator = document.getElementById('scrollIndicator');

  let dpr = 1;
  let wrapperW = 0;
  let wrapperH = 0;

  // ===== 模式切换 =====
  function setMode(mode) {
    state.mode = mode;
    modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === mode));

    // 切换画布尺寸
    resizeCanvas();

    // 切换滚动
    canvasWrapper.classList.toggle('scrollable', mode === 'longtext');
    scrollControls.classList.toggle('visible', mode === 'longtext');

    // 切换参考线/稿纸
    const isLong = mode === 'longtext';
    guideLine.classList.toggle('hidden', isLong || !state.showGuide);
    guideToggleBtn.classList.toggle('active-tool', state.showGuide && !isLong);
    ruledBg.classList.toggle('visible', isLong);

    // 长文模式下 guide toggle 用于切换稿纸显示
    if (isLong) {
      guideToggleBtn.classList.toggle('active-tool', state.showGuide);
    }

    // 更新 placeholder 提示
    placeholder.textContent = mode === 'signature' ? '请在此处签名' : '请在稿纸上书写';

    updateScrollIndicator();
  }

  modeBtns.forEach(btn => {
    btn.addEventListener('click', function () {
      setMode(this.dataset.mode);
    });
  });

  // ===== Canvas 尺寸自适应 =====
  function resizeCanvas() {
    const rect = canvasWrapper.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    wrapperW = rect.width;
    wrapperH = rect.height;

    const w = wrapperW;
    const h = state.mode === 'longtext' ? wrapperH * state.longTextPageCount : wrapperH;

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

    // 稿纸背景高度同步
    ruledBg.style.height = h + 'px';
    ruledBg.style.backgroundSize = '100% ' + state.lineSpacing + 'px';

    // 重绘历史
    redrawHistory();
  }

  // ===== History (Undo) =====
  let history = [];
  const MAX_HISTORY = 50;

  function saveState() {
    if (!state.hasDrawn) return;
    history.push(canvas.toDataURL());
    const max = state.mode === 'longtext' ? 20 : 50;
    while (history.length > max) history.shift();
  }

  function redrawHistory() {
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    if (history.length === 0) {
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

  // ===== Placeholder & Guide =====
  function updatePlaceholder() {
    placeholder.classList.toggle('hidden', state.hasDrawn);
  }

  // ===== 参考线/稿纸切换 =====
  guideToggleBtn.addEventListener('click', function () {
    state.showGuide = !state.showGuide;
    if (state.mode === 'signature') {
      guideLine.classList.toggle('hidden', !state.showGuide);
      this.classList.toggle('active-tool', state.showGuide);
    } else {
      ruledBg.classList.toggle('visible', state.showGuide);
      this.classList.toggle('active-tool', state.showGuide);
    }
  });

  // ===== 滚动控制 =====
  function updateScrollIndicator() {
    const maxScroll = canvasWrapper.scrollHeight - canvasWrapper.clientHeight;
    const pct = maxScroll > 0
      ? Math.round((canvasWrapper.scrollTop / maxScroll) * 100)
      : 0;
    scrollIndicator.textContent = pct + '%';
  }

  scrollUpBtn.addEventListener('click', function () {
    const h = canvasWrapper.clientHeight * 0.8;
    canvasWrapper.scrollTop = Math.max(0, canvasWrapper.scrollTop - h);
  });

  scrollDownBtn.addEventListener('click', function () {
    const h = canvasWrapper.clientHeight * 0.8;
    canvasWrapper.scrollTop = Math.min(
      canvasWrapper.scrollHeight - canvasWrapper.clientHeight,
      canvasWrapper.scrollTop + h
    );
  });

  canvasWrapper.addEventListener('scroll', updateScrollIndicator);

  // 长按连续滚动
  let scrollInterval = null;
  [scrollUpBtn, scrollDownBtn].forEach(btn => {
    btn.addEventListener('mousedown', startHoldScroll);
    btn.addEventListener('mouseup', stopHoldScroll);
    btn.addEventListener('mouseleave', stopHoldScroll);
    btn.addEventListener('touchstart', startHoldScroll, { passive: true });
    btn.addEventListener('touchend', stopHoldScroll);
    btn.addEventListener('touchcancel', stopHoldScroll);
  });

  function startHoldScroll(e) {
    const isUp = e.currentTarget === scrollUpBtn;
    const step = 8;
    stopHoldScroll();
    scrollInterval = setInterval(() => {
      if (isUp) {
        canvasWrapper.scrollTop = Math.max(0, canvasWrapper.scrollTop - step);
      } else {
        canvasWrapper.scrollTop = Math.min(
          canvasWrapper.scrollHeight - canvasWrapper.clientHeight,
          canvasWrapper.scrollTop + step
        );
      }
    }, 30);
  }

  function stopHoldScroll() {
    if (scrollInterval) {
      clearInterval(scrollInterval);
      scrollInterval = null;
    }
  }

  // ===== Drawing — 触摸 / 鼠标 =====
  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    // 长文模式下画布有滚动偏移
    const scrollTop = state.mode === 'longtext' ? canvasWrapper.scrollTop : 0;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top + scrollTop,
    };
  }

  function startDraw(e) {
    // 排除鼠标右键
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const pos = getPos(e);
    state.isDrawing = true;
    state.points = [pos];

    // 长文模式开始书写时自动隐藏稿纸（保留横线背景，但告诉用户）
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
      ctx.beginPath();
      ctx.moveTo(state.points[0].x, state.points[0].y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    } else if (len > 2) {
      const p0 = state.points[len - 3];
      const p1 = state.points[len - 2];
      const p2 = state.points[len - 1];
      ctx.beginPath();
      ctx.moveTo((p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
      ctx.quadraticCurveTo(p1.x, p1.y, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
      ctx.stroke();
    }

    state.hasDrawn = true;
    updatePlaceholder();

    // ===== 长文模式自动滚屏 =====
    if (state.mode === 'longtext') {
      const st = canvasWrapper.scrollTop;
      const vh = canvasWrapper.clientHeight;
      const threshold = 60;

      // 笔尖超出可视区底部 → 向下滚动
      if (pos.y > st + vh - threshold) {
        canvasWrapper.scrollTop = pos.y - vh + threshold + 20;
      }
      // 笔尖超出可视区顶部 → 向上滚动
      if (pos.y < st + threshold) {
        canvasWrapper.scrollTop = Math.max(0, pos.y - threshold);
      }
    }
  }

  function endDraw(e) {
    e.preventDefault();
    if (!state.isDrawing) return;
    state.isDrawing = false;

    if (state.hasDrawn) {
      saveState();
    }
  }

  // ===== 事件绑定 =====
  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove', draw, { passive: false });
  canvas.addEventListener('touchend', endDraw, { passive: false });
  canvas.addEventListener('touchcancel', endDraw, { passive: false });

  canvas.addEventListener('mousedown', startDraw);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', endDraw);
  canvas.addEventListener('mouseleave', endDraw);

  // 阻止长文模式下的 canvas 滚动穿透
  canvas.addEventListener('wheel', function (e) {
    if (state.mode === 'longtext') {
      canvasWrapper.scrollTop += e.deltaY;
    }
    e.preventDefault();
  }, { passive: false });

  // ===== 颜色选择 =====
  const colorBtns = document.querySelectorAll('.color-btn');
  colorBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      colorBtns.forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      state.color = this.dataset.color;
    });
  });

  // ===== 粗细选择 =====
  const sizeBtns = document.querySelectorAll('.size-btn');
  sizeBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      sizeBtns.forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      state.size = parseInt(this.dataset.size, 10);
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

    if (state.mode === 'signature') {
      guideLine.classList.toggle('hidden', !state.showGuide);
    } else {
      ruledBg.classList.toggle('visible', state.showGuide);
    }
    showToast('已清除');
  });

  // ===== 导出 PNG（透明背景） =====
  exportBtn.addEventListener('click', function () {
    if (!state.hasDrawn) {
      showToast('请先书写内容');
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

    if (maxX < minX || maxY < minY) {
      showToast('未检测到有效笔迹');
      return;
    }

    // 加内边距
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

    ectx.drawImage(
      canvas,
      cropX, cropY, cropW, cropH,
      0, 0, cropW, cropH
    );

    // 下载
    const prefix = state.mode === 'longtext' ? 'handwrite_' : 'signature_';
    const link = document.createElement('a');
    link.download = prefix + Date.now() + '.png';
    link.href = exportCanvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    const msg = state.mode === 'longtext' ? '✅ 手写内容已保存为 PNG' : '✅ 签名已保存为 PNG';
    showToast(msg);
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

  // ===== 初始化 =====
  resizeCanvas();
  updateScrollIndicator();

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
